import mongoose from "mongoose";

import CollectionRequest, {
  PAYMENT_STATUSES,
  REQUEST_STATUSES,
} from "../models/CollectionRequest.js";
import Notification from "../models/Notification.js";
import User from "../models/User.js";
import Area from "../models/Area.js";
import Category from "../models/Category.js";

function isValidId(id) {
  return typeof id === "string" && mongoose.isValidObjectId(id);
}

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function round2(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

/** Populate customer/area/category/operator without credential fields. */
function populateRequest(query) {
  return query
    .populate("customer", "name email phone role isActive")
    .populate("area", "name city description isActive")
    .populate("category", "name description pricePerKg imageUrl isActive")
    .populate("operator", "name email phone role isActive");
}

function handleRequestError(error, res, next) {
  if (error?.name === "CastError") {
    return res.status(400).json({
      success: false,
      message: `Invalid ${error.path || "id"}: ${error.value}`,
    });
  }
  if (error?.code === 11000) {
    return res.status(409).json({
      success: false,
      message: "A request with this request number already exists",
    });
  }
  if (error?.name === "ValidationError") {
    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }
  return next(error);
}

async function findActiveOperator(operatorId) {
  if (!isValidId(operatorId)) return null;
  return User.findOne({ _id: operatorId, role: "operator" });
}

async function notifyUser(userId, title, message, requestId) {
  if (!userId) return;
  await Notification.create({ user: userId, title, message, request: requestId });
}

export async function getRequests(req, res, next) {
  try {
    const filter = {};

    if (typeof req.query.search === "string" && req.query.search.trim()) {
      const searchRegex = new RegExp(escapeRegExp(req.query.search.trim()), "i");
      filter.$or = [
        { requestNumber: searchRegex },
        { customerName: searchRegex },
      ];
    }

    if (req.query.status) {
      if (!REQUEST_STATUSES.includes(req.query.status)) {
        return res.status(400).json({
          success: false,
          message: `status must be one of: ${REQUEST_STATUSES.join(", ")}`,
        });
      }
      filter.status = req.query.status;
    }

    if (req.query.paymentStatus) {
      if (!PAYMENT_STATUSES.includes(req.query.paymentStatus)) {
        return res.status(400).json({
          success: false,
          message: `paymentStatus must be one of: ${PAYMENT_STATUSES.join(", ")}`,
        });
      }
      filter.paymentStatus = req.query.paymentStatus;
    }

    const requests = await populateRequest(
      CollectionRequest.find(filter).sort({ createdAt: -1 })
    );

    return res.status(200).json({
      success: true,
      count: requests.length,
      data: requests,
    });
  } catch (error) {
    return handleRequestError(error, res, next);
  }
}

export async function getRequestById(req, res, next) {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid request id",
      });
    }

    const request = await populateRequest(CollectionRequest.findById(id));
    if (!request) {
      return res.status(404).json({
        success: false,
        message: "Collection request not found",
      });
    }

    return res.status(200).json({
      success: true,
      data: request,
    });
  } catch (error) {
    return handleRequestError(error, res, next);
  }
}

export async function createRequest(req, res, next) {
  try {
    const {
      customer,
      customerName,
      customerPhone,
      area,
      address,
      category,
      estimatedWeightKg,
      estimatedPrice,
    } = req.body ?? {};

    if (!isValidId(customer)) {
      return res.status(400).json({
        success: false,
        message: "A valid customer id is required",
      });
    }
    if (!isValidId(area)) {
      return res.status(400).json({
        success: false,
        message: "A valid area id is required",
      });
    }
    if (!isValidId(category)) {
      return res.status(400).json({
        success: false,
        message: "A valid category id is required",
      });
    }
    if (!isNonEmptyString(address)) {
      return res.status(400).json({
        success: false,
        message: "Pickup address is required",
      });
    }

    const customerDoc = await User.findById(customer);
    if (!customerDoc) {
      return res.status(404).json({
        success: false,
        message: "Customer not found",
      });
    }

    const areaDoc = await Area.findById(area);
    if (!areaDoc) {
      return res.status(404).json({
        success: false,
        message: "Area not found",
      });
    }
    if (!areaDoc.isActive) {
      return res.status(400).json({
        success: false,
        message: "Selected area is not active",
      });
    }

    const categoryDoc = await Category.findById(category);
    if (!categoryDoc) {
      return res.status(404).json({
        success: false,
        message: "Category not found",
      });
    }
    if (!categoryDoc.isActive) {
      return res.status(400).json({
        success: false,
        message: "Selected category is not active",
      });
    }

    let weight = 0;
    if (estimatedWeightKg !== undefined) {
      weight = Number(estimatedWeightKg);
      if (!Number.isFinite(weight) || weight < 0) {
        return res.status(400).json({
          success: false,
          message: "estimatedWeightKg must be a valid non-negative number",
        });
      }
    }

    let price;
    if (estimatedPrice !== undefined) {
      price = Number(estimatedPrice);
      if (!Number.isFinite(price) || price < 0) {
        return res.status(400).json({
          success: false,
          message: "estimatedPrice must be a valid non-negative number",
        });
      }
    } else {
      // Default estimate from the category's per-kg price.
      price = round2((Number(categoryDoc.pricePerKg) || 0) * weight);
    }

    const createPayload = {
      customer: customerDoc._id,
      customerName: isNonEmptyString(customerName)
        ? customerName.trim()
        : customerDoc.name,
      customerPhone: isNonEmptyString(customerPhone)
        ? customerPhone.trim()
        : customerDoc.phone || "",
      area: areaDoc._id,
      address: address.trim(),
      category: categoryDoc._id,
      estimatedWeightKg: weight,
      estimatedPrice: round2(price),
    };

    // Retry on the rare request-number collision (auto-generated suffix).
    let request = null;
    let lastDuplicateError = null;
    for (let attempt = 0; attempt < 5 && !request; attempt += 1) {
      try {
        request = await CollectionRequest.create(createPayload);
      } catch (error) {
        if (error?.code === 11000 && error?.keyPattern?.requestNumber) {
          lastDuplicateError = error;
          continue;
        }
        throw error;
      }
    }
    if (!request) throw lastDuplicateError;

    const populated = await populateRequest(CollectionRequest.findById(request._id));

    return res.status(201).json({
      success: true,
      data: populated,
    });
  } catch (error) {
    return handleRequestError(error, res, next);
  }
}

export async function approveAndAssign(req, res, next) {
  try {
    const { id } = req.params;
    const { operatorId } = req.body ?? {};

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid request id",
      });
    }
    if (!isValidId(operatorId)) {
      return res.status(400).json({
        success: false,
        message: "A valid operatorId is required",
      });
    }

    const request = await CollectionRequest.findById(id);
    if (!request) {
      return res.status(404).json({
        success: false,
        message: "Collection request not found",
      });
    }

    if (request.status !== "PENDING") {
      return res.status(400).json({
        success: false,
        message: `Only PENDING requests can be approved (current status: ${request.status})`,
      });
    }

    const operator = await findActiveOperator(operatorId);
    if (!operator) {
      return res.status(404).json({
        success: false,
        message: "Operator not found",
      });
    }
    if (!operator.isActive) {
      return res.status(400).json({
        success: false,
        message: "Selected operator is not active",
      });
    }

    request.operator = operator._id;
    request.status = "APPROVED";
    request.rejectionReason = "";
    await request.save();

    await notifyUser(
      request.customer,
      "Pickup request approved",
      `Your pickup request ${request.requestNumber} has been approved and assigned to ${operator.name}.`,
      request._id
    );
    await notifyUser(
      operator._id,
      "New pickup assigned",
      `You have been assigned pickup request ${request.requestNumber}. Please check your assigned requests.`,
      request._id
    );

    const populated = await populateRequest(CollectionRequest.findById(id));

    return res.status(200).json({
      success: true,
      message: "Request approved and operator assigned successfully.",
      data: populated,
    });
  } catch (error) {
    return handleRequestError(error, res, next);
  }
}

export async function reassignOperator(req, res, next) {
  try {
    const { id } = req.params;
    const { operatorId } = req.body ?? {};

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid request id",
      });
    }
    if (!isValidId(operatorId)) {
      return res.status(400).json({
        success: false,
        message: "A valid operatorId is required",
      });
    }

    const request = await CollectionRequest.findById(id);
    if (!request) {
      return res.status(404).json({
        success: false,
        message: "Collection request not found",
      });
    }

    if (!["PENDING", "APPROVED"].includes(request.status)) {
      return res.status(400).json({
        success: false,
        message: `Operator can only be reassigned before collection starts (current status: ${request.status})`,
      });
    }

    const operator = await findActiveOperator(operatorId);
    if (!operator) {
      return res.status(404).json({
        success: false,
        message: "Operator not found",
      });
    }
    if (!operator.isActive) {
      return res.status(400).json({
        success: false,
        message: "Selected operator is not active",
      });
    }

    request.operator = operator._id;
    await request.save();

    await notifyUser(
      request.customer,
      "Operator reassigned",
      `A new operator (${operator.name}) has been assigned to your pickup request ${request.requestNumber}.`,
      request._id
    );
    await notifyUser(
      operator._id,
      "New pickup assigned",
      `You have been assigned pickup request ${request.requestNumber}. Please check your assigned requests.`,
      request._id
    );

    const populated = await populateRequest(CollectionRequest.findById(id));

    return res.status(200).json({
      success: true,
      message: "Operator reassigned successfully.",
      data: populated,
    });
  } catch (error) {
    return handleRequestError(error, res, next);
  }
}

export async function rejectRequest(req, res, next) {
  try {
    const { id } = req.params;
    const { rejectionReason } = req.body ?? {};

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid request id",
      });
    }

    const request = await CollectionRequest.findById(id);
    if (!request) {
      return res.status(404).json({
        success: false,
        message: "Collection request not found",
      });
    }

    if (!["PENDING", "APPROVED"].includes(request.status)) {
      return res.status(400).json({
        success: false,
        message: `Request can only be rejected before collection starts (current status: ${request.status})`,
      });
    }

    if (!isNonEmptyString(rejectionReason)) {
      return res.status(400).json({
        success: false,
        message: "rejectionReason is required",
      });
    }

    request.status = "REJECTED";
    request.rejectionReason = rejectionReason.trim();
    await request.save();

    await notifyUser(
      request.customer,
      "Pickup request rejected",
      `Your pickup request ${request.requestNumber} was rejected. Reason: ${request.rejectionReason}`,
      request._id
    );

    const populated = await populateRequest(CollectionRequest.findById(id));

    return res.status(200).json({
      success: true,
      message: "Request rejected successfully.",
      data: populated,
    });
  } catch (error) {
    return handleRequestError(error, res, next);
  }
}

export async function deleteRequest(req, res, next) {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid request id",
      });
    }

    const request = await CollectionRequest.findById(id);
    if (!request) {
      return res.status(404).json({
        success: false,
        message: "Collection request not found",
      });
    }

    if (
      request.hasCollectionRecord ||
      request.hasPaymentRecord ||
      request.paymentStatus === "PAID"
    ) {
      return res.status(400).json({
        success: false,
        message:
          "This request cannot be deleted because it has collection/payment records.",
      });
    }

    await request.deleteOne();

    return res.status(200).json({
      success: true,
      action: "deleted",
      message: "Collection request deleted successfully.",
      data: request,
    });
  } catch (error) {
    return handleRequestError(error, res, next);
  }
}
