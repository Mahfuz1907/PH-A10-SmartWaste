import mongoose from "mongoose";

import CollectionRequest, {
  REQUEST_STATUSES,
} from "../models/CollectionRequest.js";
import User from "../models/User.js";
import Category from "../models/Category.js";
import RecyclingCenter from "../models/RecyclingCenter.js";
import RecyclingRecord, {
  RECYCLING_RECORD_STATUSES,
} from "../models/RecyclingRecord.js";

// Operator identity comes from the authenticated session (req.user, set by
// middleware/auth.js requireAuth/requireRole) and is scoped to that
// operator's own assigned requests. A supplied operatorId is only a fallback
// and must match the session user (see resolveOperatorId/requireOperatorId).

const MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

const NEW_ASSIGNED_STATUSES = ["APPROVED"];
const SCHEDULED_STATUSES = ["APPROVED", "SCHEDULED", "IN_PROGRESS"];
const COLLECTED_STATUSES = ["COLLECTED", "IN_PROGRESS"];

function isValidId(id) {
  return typeof id === "string" && mongoose.isValidObjectId(id);
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function round2(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

function monthKey(year, month) {
  return `${year}-${String(month).padStart(2, "0")}`;
}

function populateRequest(query) {
  return query
    .populate("customer", "name email phone role isActive")
    .populate("area", "name city description isActive")
    .populate("category", "name description pricePerKg imageUrl isActive")
    .populate("items.category", "name description pricePerKg imageUrl isActive")
    .populate("operator", "name email phone role isActive");
}

function handleOperatorDashboardError(error, res, next) {
  if (error?.name === "CastError") {
    return res.status(400).json({
      success: false,
      message: `Invalid ${error.path || "id"}: ${error.value}`,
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

async function findOperator(operatorId) {
  if (!isValidId(operatorId)) return null;
  return User.findOne({ _id: operatorId, role: "operator" });
}

function requireOperatorId(req, res) {
  const sessionOperatorId = req.user?.id ? String(req.user.id) : null;
  if (!sessionOperatorId) {
    res.status(401).json({
      success: false,
      message: "Not authorized, no authenticated operator found",
    });
    return null;
  }

  const suppliedOperatorId = req.query.operatorId ?? req.body?.operatorId;
  if (
    suppliedOperatorId !== undefined &&
    suppliedOperatorId !== "" &&
    String(suppliedOperatorId) !== sessionOperatorId
  ) {
    res.status(403).json({
      success: false,
      message: "Forbidden: you can only access your own assigned records",
    });
    return null;
  }

  if (!isValidId(sessionOperatorId)) {
    res.status(400).json({
      success: false,
      message: "A valid authenticated operator id is required",
    });
    return null;
  }
  return sessionOperatorId;
}

export async function getOperatorOverview(req, res, next) {
  try {
    const operatorId = requireOperatorId(req, res);
    if (!operatorId) return;

    const operator = await findOperator(operatorId);
    if (!operator) {
      return res.status(404).json({
        success: false,
        message: "Operator not found",
      });
    }

    const filter = { operator: new mongoose.Types.ObjectId(operatorId) };

    const [totalAssigned, newAssigned, scheduledPickups, collectedRequests, completedRequests, assignedRequests] =
      await Promise.all([
        CollectionRequest.countDocuments(filter),
        CollectionRequest.countDocuments({
          ...filter,
          status: { $in: NEW_ASSIGNED_STATUSES },
        }),
        CollectionRequest.countDocuments({
          ...filter,
          status: { $in: SCHEDULED_STATUSES },
        }),
        CollectionRequest.countDocuments({
          ...filter,
          status: { $in: COLLECTED_STATUSES },
        }),
        CollectionRequest.countDocuments({ ...filter, status: "COMPLETED" }),
        // Lean assigned list used for the JS-side chart aggregations below.
        CollectionRequest.find(filter).select(
          "status estimatedWeightKg actualWeightKg category items createdAt"
        ).lean(),
      ]);

    // Collection statistics: assigned requests grouped by status (zero-filled).
    const countByStatus = new Map();
    for (const request of assignedRequests) {
      countByStatus.set(request.status, (countByStatus.get(request.status) ?? 0) + 1);
    }
    const collectionStatistics = REQUEST_STATUSES.map((status) => ({
      status,
      count: countByStatus.get(status) ?? 0,
    }));

    // Waste category distribution: estimated weight per category across
    // assigned requests (items first, top-level category as fallback).
    const byCategory = new Map();
    for (const request of assignedRequests) {
      const lines =
        request.items && request.items.length > 0
          ? request.items.map((item) => ({
              categoryId: String(item.category?._id ?? item.category ?? ""),
              categoryName:
                item.categoryName ||
                item.category?.name ||
                "Unknown category",
              weightKg: Number(item.estimatedWeightKg) || 0,
            }))
          : [
              {
                categoryId: String(request.category?._id ?? request.category ?? ""),
                categoryName: request.category?.name || "Unknown category",
                weightKg: Number(request.estimatedWeightKg) || 0,
              },
            ];

      for (const line of lines) {
        const existing = byCategory.get(line.categoryId) ?? {
          category: line.categoryName,
          weightKg: 0,
          requests: 0,
        };
        existing.weightKg = round2(existing.weightKg + line.weightKg);
        existing.requests += 1;
        byCategory.set(line.categoryId, existing);
      }
    }
    const wasteCategoryDistribution = [...byCategory.values()]
      .map((entry) => ({ ...entry, name: entry.category }))
      .sort((a, b) => b.weightKg - a.weightKg);

    // Total collected weight: monthly completed-request weight
    // (actual ?? estimated), zero-filled for the last 6 months.
    const now = new Date();
    const monthKeys = [];
    for (let offset = 5; offset >= 0; offset -= 1) {
      const date = new Date(now.getFullYear(), now.getMonth() - offset, 1);
      monthKeys.push(monthKey(date.getFullYear(), date.getMonth() + 1));
    }
    const weightByMonth = new Map(monthKeys.map((key) => [key, 0]));
    let totalCollectedWeightKg = 0;

    for (const request of assignedRequests) {
      if (request.status !== "COMPLETED") continue;
      const weight = Number(request.actualWeightKg ?? request.estimatedWeightKg) || 0;
      totalCollectedWeightKg = round2(totalCollectedWeightKg + weight);
      const created = new Date(request.createdAt);
      if (!Number.isNaN(created.getTime())) {
        const key = monthKey(created.getUTCFullYear(), created.getUTCMonth() + 1);
        if (weightByMonth.has(key)) {
          weightByMonth.set(key, round2(weightByMonth.get(key) + weight));
        }
      }
    }

    const totalCollectedWeight = monthKeys.map((key) => {
      const [year, month] = key.split("-").map(Number);
      return {
        month: `${MONTH_NAMES[month - 1]} ${year}`,
        weightKg: weightByMonth.get(key) ?? 0,
      };
    });

    return res.status(200).json({
      success: true,
      summary: {
        totalAssigned,
        newAssigned,
        scheduledPickups,
        collectedRequests,
        completedRequests,
        totalCollectedWeightKg,
      },
      charts: {
        collectionStatistics,
        wasteCategoryDistribution,
        totalCollectedWeight,
      },
    });
  } catch (error) {
    return handleOperatorDashboardError(error, res, next);
  }
}

export async function getOperatorRequests(req, res, next) {
  try {
    const operatorId = requireOperatorId(req, res);
    if (!operatorId) return;

    const operator = await findOperator(operatorId);
    if (!operator) {
      return res.status(404).json({
        success: false,
        message: "Operator not found",
      });
    }

    const filter = { operator: new mongoose.Types.ObjectId(operatorId) };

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
    return handleOperatorDashboardError(error, res, next);
  }
}

// ---------------------------------------------------------------------------
// Operator request management + recycling (strict ownership: every endpoint
// is scoped to requests where request.operator === logged-in operatorId).
// ---------------------------------------------------------------------------

function serializeOperatorRequest(request) {
  const plain =
    request && typeof request.toObject === "function"
      ? request.toObject()
      : { ...request };
  return {
    ...plain,
    collectionStatus: plain.status,
    finalFee: plain.finalPrice ?? null,
  };
}

/**
 * Resolve { operator, request } for owner-only endpoints. Sends the error
 * response and returns null when invalid/missing/not owned.
 */
async function findOwnAssignedRequest(req, res) {
  const operatorId = requireOperatorId(req, res);
  if (!operatorId) return null;
  if (!isValidId(req.params.id)) {
    res.status(400).json({
      success: false,
      message: "Invalid request id",
    });
    return null;
  }

  const operator = await User.findOne({ _id: operatorId, role: "operator" });
  if (!operator) {
    res.status(404).json({
      success: false,
      message: "Operator not found",
    });
    return null;
  }

  const request = await CollectionRequest.findById(req.params.id);
  if (!request || String(request.operator) !== String(operatorId)) {
    res.status(404).json({
      success: false,
      message: "Collection request not found",
    });
    return null;
  }

  return { operator, request };
}

async function getPopulatedOwnRequest(id) {
  return populateRequest(CollectionRequest.findById(id));
}

function expectedCategoryIds(request) {
  if (request.items && request.items.length > 0) {
    return request.items.map((item) => String(item.category?._id ?? item.category));
  }
  return request.category ? [String(request.category?._id ?? request.category)] : [];
}

async function getRecyclingRecordsForRequest(requestId, operatorId) {
  const query = RecyclingRecord.find({ request: requestId });
  if (operatorId) query.where("operator").equals(operatorId);
  return query
    .populate("category", "name description pricePerKg imageUrl isActive")
    .populate("recyclingCenter", "name address isActive")
    .populate("operator", "name email phone role isActive")
    .sort({ createdAt: 1 })
    .lean();
}

function computeAllProcessed(request, records) {
  const expected = expectedCategoryIds(request);
  if (expected.length === 0) return false;
  const processed = new Set(
    records
      .filter((record) => record.status === "PROCESSED")
      .map((record) => String(record.category?._id ?? record.category))
  );
  return expected.every((categoryId) => processed.has(categoryId));
}

export async function getOperatorRequestById(req, res, next) {
  try {
    const found = await findOwnAssignedRequest(req, res);
    if (!found) return;

    const populated = await getPopulatedOwnRequest(found.request._id);
    const recyclingRecords = await getRecyclingRecordsForRequest(
      found.request._id,
      found.operator._id
    );

    return res.status(200).json({
      success: true,
      data: {
        ...serializeOperatorRequest(populated),
        recyclingRecords,
        recyclingSummary: {
          totalActualWeightKg: round2(
            recyclingRecords.reduce(
              (sum, record) => sum + (Number(record.actualWeight) || 0),
              0
            )
          ),
          totalRecyclableWeightKg: round2(
            recyclingRecords.reduce(
              (sum, record) => sum + (Number(record.recyclableWeight) || 0),
              0
            )
          ),
          totalNonRecyclableWeightKg: round2(
            recyclingRecords.reduce(
              (sum, record) => sum + (Number(record.nonRecyclableWeight) || 0),
              0
            )
          ),
          processedCount: recyclingRecords.filter(
            (record) => record.status === "PROCESSED"
          ).length,
          totalCount: recyclingRecords.length,
        },
      },
    });
  } catch (error) {
    return handleOperatorDashboardError(error, res, next);
  }
}

export async function scheduleOperatorRequest(req, res, next) {
  try {
    const found = await findOwnAssignedRequest(req, res);
    if (!found) return;
    const { request } = found;

    if (!["PENDING", "APPROVED", "SCHEDULED"].includes(request.status)) {
      return res.status(400).json({
        success: false,
        message: `Pickup can only be scheduled before collection (current status: ${request.status})`,
      });
    }

    const scheduledDateValue =
      req.body?.scheduledDate || req.body?.date || req.body?.preferredDate;
    const scheduledTimeSlot =
      req.body?.scheduledTimeSlot || req.body?.timeSlot || req.body?.preferredTimeSlot;

    const parsedDate = scheduledDateValue ? new Date(scheduledDateValue) : null;
    if (!parsedDate || Number.isNaN(parsedDate.getTime())) {
      return res.status(400).json({
        success: false,
        message: "A valid scheduledDate is required",
      });
    }
    if (typeof scheduledTimeSlot !== "string" || !scheduledTimeSlot.trim()) {
      return res.status(400).json({
        success: false,
        message: "scheduledTimeSlot is required",
      });
    }

    request.scheduledDate = parsedDate;
    request.scheduledTimeSlot = scheduledTimeSlot.trim();
    request.status = "SCHEDULED";
    await request.save();

    const populated = await getPopulatedOwnRequest(request._id);

    return res.status(200).json({
      success: true,
      message: "Pickup scheduled successfully.",
      data: serializeOperatorRequest(populated),
    });
  } catch (error) {
    return handleOperatorDashboardError(error, res, next);
  }
}

export async function collectOperatorRequest(req, res, next) {
  try {
    const found = await findOwnAssignedRequest(req, res);
    if (!found) return;
    const { request } = found;

    if (!["SCHEDULED", "IN_PROGRESS"].includes(request.status)) {
      return res.status(400).json({
        success: false,
        message: `Collection can only be recorded after scheduling (current status: ${request.status})`,
      });
    }

    const inputItems = req.body?.items;
    if (!Array.isArray(inputItems) || inputItems.length === 0) {
      return res.status(400).json({
        success: false,
        message: "At least one collected item is required",
      });
    }

    const collectionDateValue = req.body?.collectionDate;
    const parsedCollectionDate = collectionDateValue
      ? new Date(collectionDateValue)
      : new Date();
    if (Number.isNaN(parsedCollectionDate.getTime())) {
      return res.status(400).json({
        success: false,
        message: "collectionDate must be a valid date",
      });
    }

    const proofImageUrl =
      req.body?.proofImageUrl || req.body?.imageUrl || req.body?.image || "";
    if (proofImageUrl && typeof proofImageUrl !== "string") {
      return res.status(400).json({
        success: false,
        message: "proofImageUrl must be a URL string",
      });
    }

    // Validate every item before mutating anything.
    const validated = [];
    for (const [index, item] of inputItems.entries()) {
      const categoryId = item?.categoryId || item?.category;
      if (!isValidId(categoryId)) {
        return res.status(400).json({
          success: false,
          message: `Item ${index + 1}: a valid categoryId is required`,
        });
      }
      const actualWeightKg = Number(item.actualWeightKg);
      if (!Number.isFinite(actualWeightKg) || actualWeightKg < 0) {
        return res.status(400).json({
          success: false,
          message: `Item ${index + 1}: actualWeightKg must be a valid non-negative number`,
        });
      }
      validated.push({ categoryId: String(categoryId), actualWeightKg });
    }

    if (!request.items || request.items.length === 0) {
      const category = await Category.findById(request.category);
      request.items = [
        {
          category: request.category,
          categoryName: category?.name || "",
          estimatedWeightKg: request.estimatedWeightKg ?? 0,
          unitPriceSnapshot: Number(category?.pricePerKg) || 0,
          estimatedPrice: request.estimatedPrice ?? 0,
          description: "",
          imageUrl: "",
        },
      ];
    }

    for (const { categoryId, actualWeightKg } of validated) {
      const item = request.items.find(
        (entry) => String(entry.category) === categoryId
      );
      if (!item) {
        return res.status(400).json({
          success: false,
          message: `Category ${categoryId} is not part of this request`,
        });
      }
      item.actualWeightKg = actualWeightKg;
    }

    request.collectionDate = parsedCollectionDate;
    if (typeof req.body?.notes === "string") {
      request.collectionNotes = req.body.notes.trim();
    }
    if (typeof proofImageUrl === "string" && proofImageUrl.trim()) {
      request.collectionProofImageUrl = proofImageUrl.trim();
    }
    request.actualWeightKg = round2(
      request.items.reduce(
        (sum, item) => sum + (Number(item.actualWeightKg) || 0),
        0
      )
    );
    request.status = "COLLECTED";
    await request.save();

    const populated = await getPopulatedOwnRequest(request._id);

    return res.status(200).json({
      success: true,
      message: "Collection recorded successfully.",
      data: serializeOperatorRequest(populated),
    });
  } catch (error) {
    return handleOperatorDashboardError(error, res, next);
  }
}

export async function finalizeOperatorFee(req, res, next) {
  try {
    const found = await findOwnAssignedRequest(req, res);
    if (!found) return;
    const { request } = found;

    if (!["COLLECTED", "IN_PROGRESS"].includes(request.status)) {
      return res.status(400).json({
        success: false,
        message: `Final fee can only be calculated after collection (current status: ${request.status})`,
      });
    }

    // Backend-only calculation from saved unit-price snapshots. Any
    // unit-price/fee values sent by the client are intentionally ignored.
    let finalFee = 0;

    if (request.items && request.items.length > 0) {
      for (const item of request.items) {
        if (item.actualWeightKg == null) {
          return res.status(400).json({
            success: false,
            message:
              "Actual weights must be recorded for every category before finalizing the fee",
          });
        }
        let unitPrice = Number(item.unitPriceSnapshot) || 0;
        if (!unitPrice) {
          const category = await Category.findById(item.category);
          unitPrice = Number(category?.pricePerKg) || 0;
        }
        finalFee += Number(item.actualWeightKg) * unitPrice;
      }
    } else {
      if (request.actualWeightKg == null) {
        return res.status(400).json({
          success: false,
          message:
            "Actual collected weight must be recorded before finalizing the fee",
        });
      }
      const category = await Category.findById(request.category);
      finalFee = Number(request.actualWeightKg) * (Number(category?.pricePerKg) || 0);
    }

    request.finalPrice = round2(finalFee);
    request.status = "AWAITING_PAYMENT";
    await request.save();

    const populated = await getPopulatedOwnRequest(request._id);

    return res.status(200).json({
      success: true,
      message: "Final fee calculated successfully.",
      data: serializeOperatorRequest(populated),
    });
  } catch (error) {
    return handleOperatorDashboardError(error, res, next);
  }
}

export async function getOperatorRecycling(req, res, next) {
  try {
    const operatorId = requireOperatorId(req, res);
    if (!operatorId) return;

    const operator = await findOperator(operatorId);
    if (!operator) {
      return res.status(404).json({
        success: false,
        message: "Operator not found",
      });
    }

    const requests = await populateRequest(
      CollectionRequest.find({
        operator: new mongoose.Types.ObjectId(operatorId),
        paymentStatus: "PAID",
        status: { $ne: "COMPLETED" },
      }).sort({ createdAt: -1 })
    );

    const requestIds = requests.map((request) => request._id);
    const records = requestIds.length
      ? await RecyclingRecord.find({ request: { $in: requestIds } })
          .populate("category", "name description pricePerKg imageUrl isActive")
          .populate("recyclingCenter", "name address isActive")
          .sort({ createdAt: 1 })
          .lean()
      : [];

    const recordsByRequest = new Map();
    for (const record of records) {
      const key = String(record.request);
      if (!recordsByRequest.has(key)) recordsByRequest.set(key, []);
      recordsByRequest.get(key).push(record);
    }

    const data = requests.map((request) => {
      const plain = serializeOperatorRequest(request);
      const ownRecords = recordsByRequest.get(String(request._id)) ?? [];
      return {
        ...plain,
        recyclingRecords: ownRecords,
        allProcessed: computeAllProcessed(request.toObject(), ownRecords),
      };
    });

    return res.status(200).json({
      success: true,
      count: data.length,
      data,
    });
  } catch (error) {
    return handleOperatorDashboardError(error, res, next);
  }
}

export async function getRecyclingCenters(req, res, next) {
  try {
    const operatorId = requireOperatorId(req, res);
    if (!operatorId) return;

    const operator = await findOperator(operatorId);
    if (!operator) {
      return res.status(404).json({
        success: false,
        message: "Operator not found",
      });
    }

    const centers = await RecyclingCenter.find({ isActive: true })
      .populate("area", "name city description isActive")
      .populate("acceptedCategories", "name isActive")
      .sort({ name: 1 });

    return res.status(200).json({
      success: true,
      count: centers.length,
      data: centers,
    });
  } catch (error) {
    return handleOperatorDashboardError(error, res, next);
  }
}

export async function saveOperatorRecycling(req, res, next) {
  try {
    const operatorId = requireOperatorId(req, res);
    if (!operatorId) return;

    const operator = await findOperator(operatorId);
    if (!operator) {
      return res.status(404).json({
        success: false,
        message: "Operator not found",
      });
    }

    const requestId = req.body?.requestId || req.body?.request;
    if (!isValidId(requestId)) {
      return res.status(400).json({
        success: false,
        message: "A valid requestId is required",
      });
    }

    const request = await CollectionRequest.findById(requestId);
    if (!request || String(request.operator) !== String(operatorId)) {
      return res.status(404).json({
        success: false,
        message: "Collection request not found",
      });
    }

    if (request.paymentStatus !== "PAID") {
      return res.status(400).json({
        success: false,
        message: "Only paid requests can be processed for recycling",
      });
    }

    const markCompleted = req.body?.markCompleted === true;

    // Normalize single-record and batch payloads into one records array.
    let inputRecords = [];
    if (Array.isArray(req.body?.records)) {
      inputRecords = req.body.records;
    } else if (
      req.body?.categoryId ||
      req.body?.category ||
      req.body?.actualWeight !== undefined
    ) {
      inputRecords = [
        {
          categoryId: req.body.categoryId || req.body.category,
          actualWeight: req.body.actualWeight,
          recyclableWeight: req.body.recyclableWeight,
          nonRecyclableWeight: req.body.nonRecyclableWeight,
          recyclingCenterId:
            req.body.recyclingCenterId || req.body.recyclingCenter,
          notes: req.body.notes,
          status: req.body.status,
        },
      ];
    }

    const expectedIds = expectedCategoryIds(request);

    if (inputRecords.length === 0 && !markCompleted) {
      return res.status(400).json({
        success: false,
        message: "At least one recycling record is required",
      });
    }

    // Validate every record before writing anything.
    const validated = [];
    for (const [index, recordInput] of inputRecords.entries()) {
      const categoryId =
        recordInput?.categoryId || recordInput?.category?._id || recordInput?.category;
      if (!isValidId(categoryId) || !expectedIds.includes(String(categoryId))) {
        return res.status(400).json({
          success: false,
          message: `Record ${index + 1}: category is not part of this request`,
        });
      }

      const actualWeight = Number(recordInput.actualWeight);
      const recyclableWeight = Number(recordInput.recyclableWeight);
      const nonRecyclableWeight = Number(recordInput.nonRecyclableWeight);

      if (
        !Number.isFinite(actualWeight) ||
        !Number.isFinite(recyclableWeight) ||
        !Number.isFinite(nonRecyclableWeight) ||
        actualWeight < 0 ||
        recyclableWeight < 0 ||
        nonRecyclableWeight < 0
      ) {
        return res.status(400).json({
          success: false,
          message: `Record ${index + 1}: actualWeight, recyclableWeight and nonRecyclableWeight must be valid non-negative numbers`,
        });
      }

      if (Math.abs(recyclableWeight + nonRecyclableWeight - actualWeight) > 0.01) {
        return res.status(400).json({
          success: false,
          message: `Record ${index + 1}: recyclableWeight + nonRecyclableWeight must equal actualWeight`,
        });
      }

      const recyclingCenterId =
        recordInput.recyclingCenterId || recordInput.recyclingCenter || null;
      if (recyclingCenterId && !isValidId(recyclingCenterId)) {
        return res.status(400).json({
          success: false,
          message: `Record ${index + 1}: invalid recyclingCenterId`,
        });
      }
      if (recyclingCenterId) {
        const center = await RecyclingCenter.findById(recyclingCenterId);
        if (!center) {
          return res.status(404).json({
            success: false,
            message: `Record ${index + 1}: recycling center not found`,
          });
        }
        if (!center.isActive) {
          return res.status(400).json({
            success: false,
            message: `Record ${index + 1}: recycling center is not active`,
          });
        }
      }

      const recordStatus = recordInput.status ?? "PENDING";
      if (!RECYCLING_RECORD_STATUSES.includes(recordStatus)) {
        return res.status(400).json({
          success: false,
          message: `Record ${index + 1}: status must be one of: ${RECYCLING_RECORD_STATUSES.join(", ")}`,
        });
      }

      validated.push({
        categoryId: String(categoryId),
        actualWeight,
        recyclableWeight,
        nonRecyclableWeight,
        recyclingCenter: recyclingCenterId ? new mongoose.Types.ObjectId(recyclingCenterId) : null,
        notes: typeof recordInput.notes === "string" ? recordInput.notes.trim() : "",
        status: recordStatus,
      });
    }

    if (validated.length > 0) {
      await RecyclingRecord.bulkWrite(
        validated.map((record) => ({
          updateOne: {
            filter: {
              request: request._id,
              category: new mongoose.Types.ObjectId(record.categoryId),
            },
            update: {
              $set: {
                operator: operator._id,
                actualWeight: record.actualWeight,
                recyclableWeight: record.recyclableWeight,
                nonRecyclableWeight: record.nonRecyclableWeight,
                recyclingCenter: record.recyclingCenter,
                notes: record.notes,
                status: record.status,
              },
            },
            upsert: true,
          },
        }))
      );
    }

    const allRecords = await getRecyclingRecordsForRequest(request._id, operator._id);
    const allProcessed = computeAllProcessed(request.toObject(), allRecords);

    if (markCompleted) {
      if (!allProcessed) {
        return res.status(400).json({
          success: false,
          message:
            "All categories must be PROCESSED before marking the request COMPLETED",
          data: {
            request: serializeOperatorRequest(request),
            recyclingRecords: allRecords,
            allProcessed: false,
          },
        });
      }
      request.status = "COMPLETED";
      await request.save();
    }

    const populated = await getPopulatedOwnRequest(request._id);
    const finalRecords = await getRecyclingRecordsForRequest(
      request._id,
      operator._id
    );

    return res.status(200).json({
      success: true,
      message: markCompleted
        ? "Request marked as COMPLETED."
        : "Recycling records saved successfully.",
      data: {
        request: serializeOperatorRequest(populated),
        recyclingRecords: finalRecords,
        allProcessed: computeAllProcessed(populated.toObject(), finalRecords),
      },
    });
  } catch (error) {
    return handleOperatorDashboardError(error, res, next);
  }
}
