import mongoose from "mongoose";
import { hashPassword } from "better-auth/crypto";

import User from "../models/User.js";
import CollectionRequest from "../models/CollectionRequest.js";

// Operators are stored as User documents with role: "operator" (single
// unified user system — there is no separate Operator collection anymore).

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Request status groups used for operator statistics.
const PENDING_STATUSES = ["pending", "accepted", "operator_assigned"];
const IN_PROGRESS_STATUSES = ["picked_up", "delivered_to_center", "recycled"];
const COMPLETED_STATUSES = ["completed"];

function isValidId(id) {
  return typeof id === "string" && mongoose.isValidObjectId(id);
}

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

/** Strip credential fields and surface `fullName` (alias of the User `name` field). */
function toPublicOperator(user) {
  if (!user) return user;
  const publicUser =
    typeof user.toObject === "function" ? user.toObject() : { ...user };
  delete publicUser.password;
  delete publicUser.passwordHash;
  if (!publicUser.fullName && publicUser.name) {
    publicUser.fullName = publicUser.name;
  }
  return publicUser;
}

function round2(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

/**
 * Store the operator credential exactly as Better Auth (the active login,
 * via POST /api/auth/sign-in/email on the Next.js server) does: a
 * `providerId: "credential"` document in the `account` collection whose
 * `password` field holds Better Auth's own scrypt hash (`hashPassword`).
 * This is the single source of truth for operator passwords — the User
 * document itself never carries a password, so nothing is hashed twice
 * (no bcrypt, and the User pre-save hook never sees a password).
 */
async function upsertCredentialAccount(userId, plainTemporaryPassword) {
  const hashedPassword = await hashPassword(plainTemporaryPassword);
  const userObjectId = new mongoose.Types.ObjectId(userId);
  const now = new Date();

  await mongoose.connection.db.collection("account").updateOne(
    { userId: userObjectId, providerId: "credential" },
    {
      $set: { password: hashedPassword, updatedAt: now },
      $setOnInsert: {
        accountId: String(userId),
        providerId: "credential",
        userId: userObjectId,
        createdAt: now,
      },
    },
    { upsert: true }
  );
}

async function deleteCredentialAccount(userId) {
  await mongoose.connection.db.collection("account").deleteOne({
    userId: new mongoose.Types.ObjectId(userId),
    providerId: "credential",
  });
}

/** Aggregate operator stats from their assigned collection requests. */
function computeOperatorStats(requests) {
  const byStatus = (statuses) =>
    requests.filter((request) => statuses.includes(request.status)).length;

  return {
    totalAssigned: requests.length,
    pending: byStatus(PENDING_STATUSES),
    inProgress: byStatus(IN_PROGRESS_STATUSES),
    completed: byStatus(COMPLETED_STATUSES),
    totalWeightKg: round2(
      requests.reduce((sum, request) => sum + (Number(request.weightKg) || 0), 0)
    ),
    // Earnings are realized on completed requests (final price, else estimate).
    totalEarnings: round2(
      requests
        .filter((request) => COMPLETED_STATUSES.includes(request.status))
        .reduce(
          (sum, request) =>
            sum + (Number(request.finalPrice ?? request.estimatedPrice) || 0),
          0
        )
    ),
  };
}

async function getAssignedRequests(operatorId) {
  try {
    return await CollectionRequest.find({ operator: operatorId })
      .sort({ createdAt: -1 })
      .populate("category", "name pricePerKg imageUrl")
      .lean();
  } catch {
    // Category model not registered/populate unavailable — fall back to raw docs.
    return CollectionRequest.find({ operator: operatorId })
      .sort({ createdAt: -1 })
      .lean();
  }
}

async function findDuplicateEmail(email, excludeId = null) {
  const query = { email: email.trim().toLowerCase() };
  if (excludeId) query._id = { $ne: excludeId };
  return User.findOne(query);
}

function handleOperatorError(error, res, next) {
  if (error?.name === "CastError") {
    return res.status(400).json({
      success: false,
      message: `Invalid ${error.path || "id"}: ${error.value}`,
    });
  }
  if (error?.code === 11000) {
    return res.status(409).json({
      success: false,
      message: "An operator with this email already exists",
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

export async function getOperators(req, res, next) {
  try {
    const filter = { role: "operator" };
    if (req.query.activeOnly === "true") filter.isActive = true;

    const operators = await User.find(filter).sort({ createdAt: -1 }).lean();

    // Basic per-operator collection counts (0 when there are no requests).
    const operatorIds = operators.map((operator) => operator._id);
    const counts = operatorIds.length
      ? await CollectionRequest.aggregate([
          { $match: { operator: { $in: operatorIds } } },
          { $group: { _id: "$operator", count: { $sum: 1 } } },
        ])
      : [];
    const countByOperator = new Map(
      counts.map((entry) => [String(entry._id), entry.count])
    );

    const data = operators.map((operator) => ({
      ...toPublicOperator(operator),
      assignedRequestCount: countByOperator.get(String(operator._id)) ?? 0,
    }));

    return res.status(200).json({
      success: true,
      count: data.length,
      data,
    });
  } catch (error) {
    return handleOperatorError(error, res, next);
  }
}

export async function getOperatorById(req, res, next) {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid operator id",
      });
    }

    const operator = await User.findOne({ _id: id, role: "operator" });
    if (!operator) {
      return res.status(404).json({
        success: false,
        message: "Operator not found",
      });
    }

    const assignedRequests = await getAssignedRequests(id);

    return res.status(200).json({
      success: true,
      data: {
        ...toPublicOperator(operator),
        assignedRequests,
        stats: computeOperatorStats(assignedRequests),
      },
    });
  } catch (error) {
    return handleOperatorError(error, res, next);
  }
}

// TODO: Protect operator creation with an admin guard once JWT auth is wired:
//   router.post("/", requireAuth, requireRole("admin"), createOperator)
// Only Admin can create Operator accounts.
export async function createOperator(req, res, next) {
  try {
    const { fullName, email, phone, temporaryPassword, isActive } = req.body ?? {};

    if (
      !isNonEmptyString(fullName) ||
      !isNonEmptyString(email) ||
      !isNonEmptyString(phone) ||
      !isNonEmptyString(temporaryPassword)
    ) {
      return res.status(400).json({
        success: false,
        message: "fullName, email, phone, and temporaryPassword are required",
      });
    }

    if (!EMAIL_PATTERN.test(email.trim())) {
      return res.status(400).json({
        success: false,
        message: "email must be a valid email address",
      });
    }

    if (temporaryPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: "temporaryPassword must be at least 6 characters",
      });
    }

    if (isActive !== undefined && typeof isActive !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "isActive must be a boolean",
      });
    }

    // Emails are unique across all users, so this duplicate check is case-insensitive.
    const existing = await findDuplicateEmail(email);
    if (existing) {
      return res.status(409).json({
        success: false,
        message: "An operator with this email already exists",
      });
    }

    // No password on the User document: the credential lives in the Better
    // Auth `account` collection (see upsertCredentialAccount), hashed once
    // with Better Auth's hashPassword — the same way Better Auth stores
    // passwords when users sign up through it.
    const operator = await User.create({
      name: fullName.trim(), // User model stores the display name as `name`
      email: email.trim().toLowerCase(),
      phone: phone.trim(),
      role: "operator",
      mustChangePassword: true,
      ...(isActive !== undefined ? { isActive } : {}),
    });

    try {
      await upsertCredentialAccount(operator._id, temporaryPassword);
    } catch (credentialError) {
      // Roll back the user so a failed credential write leaves no orphan account.
      await User.deleteOne({ _id: operator._id, role: "operator" });
      throw credentialError;
    }

    return res.status(201).json({
      success: true,
      data: toPublicOperator(operator),
    });
  } catch (error) {
    return handleOperatorError(error, res, next);
  }
}

export async function updateOperator(req, res, next) {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid operator id",
      });
    }

    const existingOperator = await User.findOne({ _id: id, role: "operator" });
    if (!existingOperator) {
      return res.status(404).json({
        success: false,
        message: "Operator not found",
      });
    }

    const { fullName, email, phone, isActive, temporaryPassword } = req.body ?? {};
    const updates = {};

    if (fullName !== undefined) {
      if (!isNonEmptyString(fullName)) {
        return res.status(400).json({
          success: false,
          message: "Full name cannot be empty",
        });
      }
      updates.name = fullName.trim();
    }

    if (email !== undefined) {
      if (!isNonEmptyString(email) || !EMAIL_PATTERN.test(email.trim())) {
        return res.status(400).json({
          success: false,
          message: "email must be a valid email address",
        });
      }
      const duplicate = await findDuplicateEmail(email, id);
      if (duplicate) {
        return res.status(409).json({
          success: false,
          message: "An operator with this email already exists",
        });
      }
      updates.email = email.trim().toLowerCase();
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

    if (isActive !== undefined) {
      if (typeof isActive !== "boolean") {
        return res.status(400).json({
          success: false,
          message: "isActive must be a boolean",
        });
      }
      updates.isActive = isActive;
    }

    let plainTemporaryPassword = null;
    if (temporaryPassword !== undefined) {
      if (typeof temporaryPassword !== "string" || temporaryPassword.length < 6) {
        return res.status(400).json({
          success: false,
          message: "temporaryPassword must be at least 6 characters",
        });
      }
      // Stored as a Better Auth credential account below (hashed once with
      // Better Auth's hashPassword) — never on the User document.
      plainTemporaryPassword = temporaryPassword;
      updates.mustChangePassword = true;
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid fields provided for update",
      });
    }

    const operator = await User.findOneAndUpdate(
      { _id: id, role: "operator" },
      updates,
      { new: true, runValidators: true }
    );

    if (plainTemporaryPassword) {
      await upsertCredentialAccount(id, plainTemporaryPassword);
      // Remove any legacy bcrypt password from the User doc (single source
      // of truth is now the Better Auth credential account).
      await User.updateOne(
        { _id: id, role: "operator" },
        { $unset: { password: "" } }
      );
    }

    return res.status(200).json({
      success: true,
      data: toPublicOperator(operator),
    });
  } catch (error) {
    return handleOperatorError(error, res, next);
  }
}

export async function deleteOperator(req, res, next) {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid operator id",
      });
    }

    const operator = await User.findOne({ _id: id, role: "operator" });
    if (!operator) {
      return res.status(404).json({
        success: false,
        message: "Operator not found",
      });
    }

    const hasCollectionRecords = await CollectionRequest.exists({ operator: id });
    if (hasCollectionRecords) {
      await User.updateOne(
        { _id: id, role: "operator" },
        { $set: { isActive: false } }
      );
      const deactivated = await User.findOne({ _id: id, role: "operator" });

      return res.status(200).json({
        success: true,
        action: "deactivated",
        message:
          "Operator has existing collection records and was deactivated instead.",
        data: toPublicOperator(deactivated),
      });
    }

    const deletedOperator = toPublicOperator(operator);
    await User.deleteOne({ _id: id, role: "operator" });
    await deleteCredentialAccount(id);

    return res.status(200).json({
      success: true,
      action: "deleted",
      message: "Operator deleted successfully.",
      data: deletedOperator,
    });
  } catch (error) {
    return handleOperatorError(error, res, next);
  }
}
