import mongoose from "mongoose";

import CollectionRequest, {
  REQUEST_STATUSES,
} from "../models/CollectionRequest.js";
import User from "../models/User.js";
import Area from "../models/Area.js";
import Category from "../models/Category.js";
import Payment from "../models/Payment.js";

// Customer identity comes from the authenticated session (req.user, set by
// middleware/auth.js requireAuth/requireRole) and is scoped to that
// customer's own records. A supplied customerId is only a fallback and must
// match the session user (see resolveCustomerId).

const WEIGHT_EXPR = { $ifNull: ["$actualWeightKg", "$estimatedWeightKg", 0] };
const REVENUE_EXPR = { $ifNull: ["$finalPrice", "$estimatedPrice", 0] };

function isValidId(id) {
  return typeof id === "string" && mongoose.isValidObjectId(id);
}

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function round2(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function populateRequest(query) {
  return query
    .populate("area", "name city description isActive")
    .populate("category", "name description pricePerKg imageUrl isActive")
    .populate("items.category", "name description pricePerKg imageUrl isActive")
    .populate("operator", "name email phone role isActive");
}

// Statuses in which a customer may still cancel (before collection starts).
// REQUESTED is accepted as a legacy alias for PENDING so existing DB records
// behave consistently without requiring a migration.
const PENDING_STATUSES = ["PENDING", "REQUESTED"];
const SCHEDULED_STATUSES = ["SCHEDULED"];
const CANCELLABLE_STATUSES = ["PENDING", "REQUESTED", "APPROVED", "SCHEDULED"];

function toPublicCustomer(user) {
  if (!user) return user;
  const publicUser =
    typeof user.toObject === "function" ? user.toObject() : { ...user };
  delete publicUser.password;
  delete publicUser.passwordHash;
  return publicUser;
}

function resolveCustomerId(req, res) {
  const sessionCustomerId = req.user?.id ? String(req.user.id) : null;
  if (!sessionCustomerId) {
    res.status(401).json({
      success: false,
      message: "Not authorized, no authenticated customer found",
    });
    return null;
  }

  const suppliedCustomerId =
    req.query.customerId ?? req.body?.customerId ?? req.body?.customer;
  if (
    suppliedCustomerId !== undefined &&
    suppliedCustomerId !== "" &&
    String(suppliedCustomerId) !== sessionCustomerId
  ) {
    res.status(403).json({
      success: false,
      message: "Forbidden: you can only access your own records",
    });
    return null;
  }

  if (!isValidId(sessionCustomerId)) {
    res.status(400).json({
      success: false,
      message: "A valid authenticated customer id is required",
    });
    return null;
  }

  return sessionCustomerId;
}

function handleCustomerError(error, res, next) {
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

async function findCustomer(customerId) {
  if (!isValidId(customerId)) return null;
  return User.findOne({ _id: customerId, role: "customer" });
}

export async function getCustomerOverview(req, res, next) {
  try {
    const customerId = resolveCustomerId(req, res);
    if (!customerId) return;

    const customer = await findCustomer(customerId);
    if (!customer) {
      return res.status(404).json({
        success: false,
        message: "Customer not found",
      });
    }

    const customerObjectId = new mongoose.Types.ObjectId(customerId);
    const baseFilter = { customer: customerObjectId };

    const [totalRequests, pendingRequests, scheduledPickups, completedCollections, wasteAgg, revenueAgg, statusAgg, recentRequests] =
      await Promise.all([
        CollectionRequest.countDocuments(baseFilter),
        CollectionRequest.countDocuments({
          ...baseFilter,
          status: { $in: PENDING_STATUSES },
        }),
        CollectionRequest.countDocuments({
          ...baseFilter,
          status: { $in: SCHEDULED_STATUSES },
        }),
        CollectionRequest.countDocuments({ ...baseFilter, status: "COMPLETED" }),
        CollectionRequest.aggregate([
          { $match: { customer: customerObjectId, status: "COMPLETED" } },
          { $group: { _id: null, total: { $sum: WEIGHT_EXPR } } },
        ]),
        CollectionRequest.aggregate([
          { $match: { customer: customerObjectId, paymentStatus: "PAID" } },
          { $group: { _id: null, total: { $sum: REVENUE_EXPR } } },
        ]),
        CollectionRequest.aggregate([
          { $match: baseFilter },
          { $group: { _id: "$status", count: { $sum: 1 } } },
        ]),
        populateRequest(
          CollectionRequest.find(baseFilter).sort({ createdAt: -1 }).limit(5)
        ),
      ]);

    const countByStatus = new Map(
      statusAgg.map((entry) => [entry._id, entry.count])
    );
    const legacyRequestedCount = countByStatus.get("REQUESTED") ?? 0;

    return res.status(200).json({
      success: true,
      summary: {
        totalRequests,
        pendingRequests,
        scheduledPickups,
        completedCollections,
        totalWasteCollected: round2(wasteAgg[0]?.total ?? 0),
        totalAmountPaid: round2(revenueAgg[0]?.total ?? 0),
      },
      recentRequests,
      statusOverview: REQUEST_STATUSES.map((status) => ({
        status,
        count:
          (countByStatus.get(status) ?? 0) +
          (status === "PENDING" ? legacyRequestedCount : 0),
      })),
    });
  } catch (error) {
    return handleCustomerError(error, res, next);
  }
}

export async function createCustomerRequest(req, res, next) {
  try {
    const body = req.body ?? {};
    const customerId = resolveCustomerId(req, res);
    if (!customerId) return;
    const { address, areaId, preferredDate, preferredTimeSlot, instructions } = body;

    // Multi-category payload; also tolerate common alternate key names and a
    // legacy single-category shape ({ categoryId/category, estimatedWeightKg }).
    const rawItems =
      body.items ||
      body.categories ||
      body.selectedCategories ||
      (body.categoryId || body.category
        ? [
            {
              categoryId: body.categoryId || body.category,
              estimatedWeightKg: body.estimatedWeightKg,
              description: body.description,
              image: body.image,
              imageUrl: body.imageUrl,
            },
          ]
        : null);

    if (!isValidId(customerId)) {
      return res.status(400).json({
        success: false,
        message: "A valid customerId is required",
      });
    }
    if (!Array.isArray(rawItems) || rawItems.length === 0) {
      return res.status(400).json({
        success: false,
        message: "At least one category item is required",
      });
    }
    if (!isNonEmptyString(address)) {
      return res.status(400).json({
        success: false,
        message: "Pickup address is required",
      });
    }
    if (!isValidId(areaId)) {
      return res.status(400).json({
        success: false,
        message: "A valid areaId is required",
      });
    }
    const parsedPreferredDate = preferredDate ? new Date(preferredDate) : null;
    if (!parsedPreferredDate || Number.isNaN(parsedPreferredDate.getTime())) {
      return res.status(400).json({
        success: false,
        message: "A valid preferredDate is required",
      });
    }
    if (!isNonEmptyString(preferredTimeSlot)) {
      return res.status(400).json({
        success: false,
        message: "Preferred time slot is required",
      });
    }

    const customer = await findCustomer(customerId);
    if (!customer) {
      return res.status(404).json({
        success: false,
        message: "Customer not found",
      });
    }

    const area = await Area.findById(areaId);
    if (!area) {
      return res.status(404).json({
        success: false,
        message: "Area not found",
      });
    }
    if (!area.isActive) {
      return res.status(400).json({
        success: false,
        message: "Selected area is not active",
      });
    }

    // Validate every item and snapshot the Admin-defined unit prices now.
    const items = [];
    let totalWeightKg = 0;
    let totalEstimatedPrice = 0;

    for (const [index, item] of rawItems.entries()) {
      const categoryId = item?.categoryId || item?.category || item?._id;
      if (!isValidId(categoryId)) {
        return res.status(400).json({
          success: false,
          message: `Item ${index + 1}: a valid categoryId is required`,
        });
      }

      const weight = Number(item.estimatedWeightKg);
      if (!Number.isFinite(weight) || weight < 0) {
        return res.status(400).json({
          success: false,
          message: `Item ${index + 1}: estimatedWeightKg must be a valid non-negative number`,
        });
      }

      const imageValue = item.imageUrl ?? item.image;
      if (imageValue !== undefined && typeof imageValue !== "string") {
        return res.status(400).json({
          success: false,
          message: `Item ${index + 1}: image must be a URL string`,
        });
      }

      const category = await Category.findById(categoryId);
      if (!category) {
        return res.status(404).json({
          success: false,
          message: `Item ${index + 1}: category not found`,
        });
      }
      if (!category.isActive) {
        return res.status(400).json({
          success: false,
          message: `Item ${index + 1}: selected category is not active`,
        });
      }

      const unitPriceSnapshot = round2(Number(category.pricePerKg) || 0);
      const itemPrice = round2(unitPriceSnapshot * weight);
      totalWeightKg = round2(totalWeightKg + weight);
      totalEstimatedPrice = round2(totalEstimatedPrice + itemPrice);

      items.push({
        category: category._id,
        categoryName: category.name,
        estimatedWeightKg: weight,
        unitPriceSnapshot,
        estimatedPrice: itemPrice,
        description: typeof item.description === "string" ? item.description.trim() : "",
        imageUrl: typeof imageValue === "string" ? imageValue.trim() : "",
      });
    }

    // Status/payment/operator are forced server-side — a customer can never
    // assign an operator or approve their own request. (The existing request
    // lifecycle's initial status is PENDING, which the admin approve flow
    // operates on.)
    const createPayload = {
      customer: customer._id,
      customerName: customer.name,
      customerPhone: customer.phone || "",
      area: area._id,
      address: address.trim(),
      category: items[0].category,
      estimatedWeightKg: totalWeightKg,
      estimatedPrice: totalEstimatedPrice,
      items,
      preferredDate: parsedPreferredDate,
      preferredTimeSlot: preferredTimeSlot.trim(),
      instructions: typeof instructions === "string" ? instructions.trim() : "",
      operator: null,
      status: "PENDING",
      paymentStatus: "UNPAID",
    };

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
    return handleCustomerError(error, res, next);
  }
}

export async function getCustomerRequests(req, res, next) {
  try {
    const customerId = resolveCustomerId(req, res);
    if (!customerId) return;

    const customer = await findCustomer(customerId);
    if (!customer) {
      return res.status(404).json({
        success: false,
        message: "Customer not found",
      });
    }

    const filter = { customer: new mongoose.Types.ObjectId(customerId) };

    if (typeof req.query.search === "string" && req.query.search.trim()) {
      filter.requestNumber = new RegExp(
        escapeRegExp(req.query.search.trim()),
        "i"
      );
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

    const sortOrder = req.query.sort === "asc" ? 1 : -1;
    const requests = await populateRequest(
      CollectionRequest.find(filter).sort({ createdAt: sortOrder })
    );

    return res.status(200).json({
      success: true,
      count: requests.length,
      data: requests,
    });
  } catch (error) {
    return handleCustomerError(error, res, next);
  }
}

async function findOwnRequest(req, res) {
  const customerId = resolveCustomerId(req, res);
  if (!customerId) return null;
  if (!isValidId(req.params.id)) {
    res.status(400).json({
      success: false,
      message: "Invalid request id",
    });
    return null;
  }

  const request = await CollectionRequest.findById(req.params.id);
  // Owner-only: another customer's request is indistinguishable from missing.
  if (!request || String(request.customer) !== String(customerId)) {
    res.status(404).json({
      success: false,
      message: "Collection request not found",
    });
    return null;
  }
  return request;
}

export async function getCustomerRequestById(req, res, next) {
  try {
    const request = await findOwnRequest(req, res);
    if (!request) return;

    const populated = await populateRequest(
      CollectionRequest.findById(request._id)
    );
    const plain = populated.toObject();

    return res.status(200).json({
      success: true,
      data: {
        ...plain,
        collectionStatus: plain.status,
        scheduledPickupDate: plain.preferredDate ?? null,
        pickupAddress: plain.address,
        finalCollectionFee: plain.finalPrice ?? null,
        recyclingSummary: {
          totalEstimatedWeightKg: plain.estimatedWeightKg ?? 0,
          actualCollectedWeightKg: plain.actualWeightKg ?? null,
          items: (plain.items ?? []).map((item) => ({
            category:
              item.category && typeof item.category === "object"
                ? item.category.name
                : item.categoryName || "Category",
            estimatedWeightKg: item.estimatedWeightKg ?? 0,
            unitPriceSnapshot: item.unitPriceSnapshot ?? 0,
            estimatedPrice: item.estimatedPrice ?? 0,
            description: item.description ?? "",
          })),
        },
      },
    });
  } catch (error) {
    return handleCustomerError(error, res, next);
  }
}

export async function cancelCustomerRequest(req, res, next) {
  try {
    const request = await findOwnRequest(req, res);
    if (!request) return;

    if (!CANCELLABLE_STATUSES.includes(request.status)) {
      return res.status(400).json({
        success: false,
        message: `Request cannot be cancelled once collection has started (current status: ${request.status})`,
      });
    }

    request.status = "CANCELLED";
    await request.save();

    const populated = await populateRequest(CollectionRequest.findById(request._id));

    return res.status(200).json({
      success: true,
      message: "Collection request cancelled successfully.",
      data: populated,
    });
  } catch (error) {
    return handleCustomerError(error, res, next);
  }
}

export async function getCustomerPayments(req, res, next) {
  try {
    const customerId = resolveCustomerId(req, res);
    if (!customerId) return;

    const customer = await findCustomer(customerId);
    if (!customer) {
      return res.status(404).json({
        success: false,
        message: "Customer not found",
      });
    }

    const payments = await Payment.find({
      user: new mongoose.Types.ObjectId(customerId),
    })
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
    return handleCustomerError(error, res, next);
  }
}

export async function getCustomerProfile(req, res, next) {
  try {
    const customerId = resolveCustomerId(req, res);
    if (!customerId) return;

    const customer = await findCustomer(customerId);
    if (!customer) {
      return res.status(404).json({
        success: false,
        message: "Customer not found",
      });
    }

    const publicUser = toPublicCustomer(customer);

    return res.status(200).json({
      success: true,
      data: {
        id: publicUser._id,
        name: publicUser.name,
        fullName: publicUser.fullName || publicUser.name,
        email: publicUser.email,
        phone: publicUser.phone || "",
        role: publicUser.role,
        isActive: publicUser.isActive,
        mustChangePassword: Boolean(publicUser.mustChangePassword),
        avatarUrl: publicUser.avatarUrl || "",
        createdAt: publicUser.createdAt,
        updatedAt: publicUser.updatedAt,
      },
    });
  } catch (error) {
    return handleCustomerError(error, res, next);
  }
}

export async function updateCustomerProfile(req, res, next) {
  try {
    const customerId = resolveCustomerId(req, res);
    if (!customerId) return;

    const customer = await findCustomer(customerId);
    if (!customer) {
      return res.status(404).json({
        success: false,
        message: "Customer not found",
      });
    }

    const { fullName, name, phone } = req.body ?? {};
    const updates = {};

    const nextName = fullName ?? name;
    if (nextName !== undefined) {
      if (!isNonEmptyString(nextName)) {
        return res.status(400).json({
          success: false,
          message: "Full name cannot be empty",
        });
      }
      updates.name = nextName.trim();
    }

    if (phone !== undefined) {
      if (!isNonEmptyString(phone)) {
        return res.status(400).json({
          success: false,
          message: "Phone number cannot be empty",
        });
      }
      updates.phone = phone.trim();
    }

    // NOTE: email is intentionally never updatable through this endpoint.

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid fields provided for update",
      });
    }

    const updated = await User.findOneAndUpdate(
      { _id: customerId, role: "customer" },
      updates,
      { new: true, runValidators: true }
    );
    const publicUser = toPublicCustomer(updated);

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully.",
      data: {
        id: publicUser._id,
        name: publicUser.name,
        fullName: publicUser.fullName || publicUser.name,
        email: publicUser.email,
        phone: publicUser.phone || "",
        role: publicUser.role,
        isActive: publicUser.isActive,
        mustChangePassword: Boolean(publicUser.mustChangePassword),
        avatarUrl: publicUser.avatarUrl || "",
        createdAt: publicUser.createdAt,
        updatedAt: publicUser.updatedAt,
      },
    });
  } catch (error) {
    return handleCustomerError(error, res, next);
  }
}
