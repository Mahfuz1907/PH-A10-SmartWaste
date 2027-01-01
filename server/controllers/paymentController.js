import mongoose from "mongoose";

import Payment from "../models/Payment.js";
import CollectionRequest from "../models/CollectionRequest.js";
import {
  getCallbackUrls,
  getSslcommerzConfig,
  initiateSslcommerzPayment,
  validateSslcommerzTransaction,
} from "../config/sslcommerz.js";

function isValidId(id) {
  return typeof id === "string" && mongoose.isValidObjectId(id);
}

function round2(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

function getFrontendBaseUrl(req) {
  const configured =
    process.env.CLIENT_URL ||
    process.env.FRONTEND_URL ||
    process.env.NEXT_PUBLIC_BETTER_AUTH_URL ||
    process.env.BETTER_AUTH_URL;
  if (configured) return configured.replace(/\/$/, "");

  // On a single-domain deployment the API host also serves the frontend.
  const host = req?.get?.("host");
  if (host) return `${req.protocol}://${host}`;

  return "http://localhost:3000";
}

function generateTransactionId() {
  const randomPart = new mongoose.Types.ObjectId().toString().slice(-6).toUpperCase();
  return `SWP${Date.now()}${randomPart}`;
}

function paymentAmountForRequest(request) {
  return round2(Number(request.finalPrice ?? request.estimatedPrice) || 0);
}

async function findPaymentByTransactionId(transactionId) {
  if (!transactionId) return null;
  return Payment.findOne({ transactionId: String(transactionId) });
}

/**
 * Verify a gateway callback/IPN server-side and, only on a validated
 * transaction matching this payment record, mark the payment + request PAID.
 * Collection `status` is intentionally left untouched (separation of
 * collection lifecycle from payment state); duplicate verified callbacks
 * for an already-PAID request do not create a second PAID transition.
 */
async function verifyAndMarkPaid(payment, callbackBody) {
  const valId = callbackBody?.val_id;
  if (!valId) return { verified: false, reason: "missing val_id" };

  let validation;
  try {
    validation = await validateSslcommerzTransaction(valId);
  } catch {
    return { verified: false, reason: "validation request failed" };
  }

  const status = String(validation?.status || "").toUpperCase();
  const isValidStatus = status === "VALID" || status === "VALIDATED";
  const tranMatches =
    String(validation?.tran_id || "") === String(payment.transactionId);
  const amountMatches =
    validation?.amount === undefined ||
    Math.abs(Number(validation.amount) - Number(payment.amount)) <= 0.01;
  const currencyMatches =
    !validation?.currency || String(validation.currency).toUpperCase() === "BDT";

  if (!isValidStatus || !tranMatches || !amountMatches || !currencyMatches) {
    return { verified: false, reason: "validation mismatch", validation };
  }

  const gatewayResponse = { callback: callbackBody, validation };

  // Atomically transition the request's paymentStatus to PAID only if it is
  // not already PAID — prevents two concurrent verified callbacks / duplicate
  // transactions from marking the same request paid twice. The collection
  // request `status` (request lifecycle) is deliberately left untouched.
  let paidRequest = null;
  if (payment.collectionRequest) {
    paidRequest = await CollectionRequest.findOneAndUpdate(
      {
        _id: payment.collectionRequest,
        paymentStatus: { $ne: "PAID" },
      },
      { $set: { paymentStatus: "PAID", hasPaymentRecord: true } },
      { new: true }
    );
  }

  const duplicate = !paidRequest;
  payment.status = "paid";
  payment.paidAt = new Date();
  payment.gatewayResponse = gatewayResponse;
  await payment.save();

  return {
    verified: true,
    duplicate,
    request: paidRequest || (payment.collectionRequest
      ? await CollectionRequest.findById(payment.collectionRequest)
      : null),
  };
}

function frontendPaymentRedirect(res, outcome, payment, req) {
  const params = new URLSearchParams({ payment: outcome });
  if (payment?.transactionId) params.set("tran_id", String(payment.transactionId));
  return res.redirect(
    `${getFrontendBaseUrl(req)}/dashboard/payments?${params.toString()}`
  );
}

export async function initPayment(req, res, next) {
  try {
    const requestId = req.body?.requestId || req.body?.collectionRequestId;
    if (!isValidId(requestId)) {
      return res.status(400).json({
        success: false,
        message: "A valid requestId is required",
      });
    }

    const collectionRequest = await CollectionRequest.findById(requestId);
    if (
      !collectionRequest ||
      String(collectionRequest.customer) !== String(req.user.id)
    ) {
      return res.status(404).json({
        success: false,
        message: "Collection request not found",
      });
    }

    if (collectionRequest.paymentStatus === "PAID") {
      return res.status(400).json({
        success: false,
        message: "This request has already been paid",
      });
    }

    if (["REJECTED", "CANCELLED"].includes(collectionRequest.status)) {
      return res.status(400).json({
        success: false,
        message: `This request cannot be paid (current status: ${collectionRequest.status})`,
      });
    }

    const amount = paymentAmountForRequest(collectionRequest);
    if (!(amount > 0)) {
      return res.status(400).json({
        success: false,
        message: "No payable amount is available for this request yet",
      });
    }

    const config = getSslcommerzConfig();
    if (!config.storeId || !config.storePassword) {
      return res.status(500).json({
        success: false,
        message: "Payment gateway is not configured",
      });
    }

    const transactionId = generateTransactionId();
    const payment = await Payment.create({
      user: req.user.id,
      collectionRequest: collectionRequest._id,
      amount,
      currency: "BDT",
      status: "initiated",
      method: "sslcommerz",
      transactionId,
      gatewayResponse: null,
    });

    // Mark the request as having a payment record (blocks admin hard-delete)
    // and show PENDING in the customer UI until a verified callback arrives.
    await CollectionRequest.updateOne(
      { _id: collectionRequest._id, paymentStatus: { $ne: "PAID" } },
      { $set: { paymentStatus: "PENDING", hasPaymentRecord: true } }
    );

    const callbacks = getCallbackUrls();

    try {
      const gatewayData = await initiateSslcommerzPayment({
        totalAmount: amount.toFixed(2),
        currency: "BDT",
        transactionId,
        successUrl: callbacks.successUrl,
        failUrl: callbacks.failUrl,
        cancelUrl: callbacks.cancelUrl,
        ipnUrl: callbacks.ipnUrl,
        customerName: collectionRequest.customerName || req.user.name || "Customer",
        customerEmail: req.user.email || "customer@example.com",
        customerPhone: collectionRequest.customerPhone || req.user.phone || "",
        shipName: collectionRequest.customerName || req.user.name || "Customer",
        shipAddress: collectionRequest.address || "Bangladesh",
        productName: `Waste collection ${collectionRequest.requestNumber}`,
        valueA: String(collectionRequest._id),
      });

      payment.gatewayResponse = { init: gatewayData };
      await payment.save();

      return res.status(200).json({
        success: true,
        data: {
          paymentId: payment._id,
          transactionId,
          amount,
          currency: "BDT",
          status: payment.status,
          paymentUrl: gatewayData.GatewayPageURL,
        },
      });
    } catch (gatewayError) {
      payment.status = "failed";
      payment.gatewayResponse = {
        error: gatewayError.message,
        ...(gatewayError.gatewayResponse ? { init: gatewayError.gatewayResponse } : {}),
      };
      await payment.save().catch(() => {});

      return res.status(502).json({
        success: false,
        message: gatewayError.message || "Payment initiation failed",
      });
    }
  } catch (error) {
    return next(error);
  }
}

export async function handleSuccess(req, res, next) {
  try {
    const transactionId = req.body?.tran_id || req.body?.tranid;
    const payment = await findPaymentByTransactionId(transactionId);
    if (!payment) {
      return frontendPaymentRedirect(res, "failed", null);
    }

    const result = await verifyAndMarkPaid(payment, req.body);
    return frontendPaymentRedirect(
      res,
      result.verified ? "success" : "failed",
      payment,
      req
    );
  } catch (error) {
    return next(error);
  }
}

export async function handleFail(req, res, next) {
  try {
    const transactionId = req.body?.tran_id || req.body?.tranid;
    const payment = await findPaymentByTransactionId(transactionId);
    if (payment && payment.status !== "paid") {
      payment.status = "failed";
      payment.gatewayResponse = req.body;
      await payment.save();
      if (payment.collectionRequest) {
        await CollectionRequest.updateOne(
          { _id: payment.collectionRequest, paymentStatus: "PENDING" },
          { $set: { paymentStatus: "FAILED" } }
        );
      }
    }
    return frontendPaymentRedirect(res, "failed", payment, req);
  } catch (error) {
    return next(error);
  }
}

export async function handleCancel(req, res, next) {
  try {
    const transactionId = req.body?.tran_id || req.body?.tranid;
    const payment = await findPaymentByTransactionId(transactionId);
    if (payment && payment.status !== "paid") {
      payment.status = "cancelled";
      payment.gatewayResponse = req.body;
      await payment.save();
      if (payment.collectionRequest) {
        await CollectionRequest.updateOne(
          { _id: payment.collectionRequest, paymentStatus: "PENDING" },
          { $set: { paymentStatus: "UNPAID" } }
        );
      }
    }
    return frontendPaymentRedirect(res, "cancelled", payment, req);
  } catch (error) {
    return next(error);
  }
}

export async function handleIpn(req, res, next) {
  try {
    const transactionId = req.body?.tran_id || req.body?.tranid;
    const payment = await findPaymentByTransactionId(transactionId);
    if (!payment) {
      return res.status(404).json({
        success: false,
        message: "Transaction not found",
      });
    }

    const result = await verifyAndMarkPaid(payment, req.body);

    return res.status(200).json({
      success: result.verified,
      message: result.verified
        ? "Payment verified"
        : "IPN received but payment could not be verified",
      data: {
        transactionId: payment.transactionId,
        status: payment.status,
        duplicate: Boolean(result.duplicate),
      },
    });
  } catch (error) {
    return next(error);
  }
}

export async function getMyPayments(req, res, next) {
  try {
    const payments = await Payment.find({ user: req.user.id })
      .populate(
        "collectionRequest",
        "requestNumber status paymentStatus estimatedPrice estimatedWeightKg actualWeightKg"
      )
      .sort({ createdAt: -1 })
      .lean();

    const data = payments.map((payment) => ({
      ...payment,
      requestNumber: payment.collectionRequest?.requestNumber ?? null,
      transactionId: payment.transactionId ?? null,
      amount: payment.amount,
      currency: payment.currency || "BDT",
      paymentMethod: payment.method || "sslcommerz",
      paymentDate: payment.paidAt ?? payment.createdAt,
      paymentStatus: String(payment.status || "initiated").toUpperCase(),
      details: payment.gatewayResponse ?? null,
    }));

    return res.status(200).json({
      success: true,
      count: data.length,
      data,
    });
  } catch (error) {
    return next(error);
  }
}

export async function getPaymentByTransactionId(req, res, next) {
  try {
    const payment = await Payment.findOne({
      transactionId: req.params.transactionId,
      user: req.user.id,
    })
      .populate(
        "collectionRequest",
        "requestNumber status paymentStatus estimatedPrice estimatedWeightKg actualWeightKg"
      )
      .lean();

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: "Payment not found",
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        ...payment,
        requestNumber: payment.collectionRequest?.requestNumber ?? null,
        transactionId: payment.transactionId ?? null,
        amount: payment.amount,
        currency: payment.currency || "BDT",
        paymentMethod: payment.method || "sslcommerz",
        paymentDate: payment.paidAt ?? payment.createdAt,
        paymentStatus: String(payment.status || "initiated").toUpperCase(),
        details: payment.gatewayResponse ?? null,
      },
    });
  } catch (error) {
    return next(error);
  }
}
