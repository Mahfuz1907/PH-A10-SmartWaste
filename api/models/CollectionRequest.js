import mongoose from "mongoose";

export const REQUEST_STATUSES = [
  "PENDING",
  "APPROVED",
  "SCHEDULED",
  "IN_PROGRESS",
  "COLLECTED",
  "AWAITING_PAYMENT",
  "COMPLETED",
  "REJECTED",
  "CANCELLED",
];

export const PAYMENT_STATUSES = [
  "UNPAID",
  "PENDING",
  "PAID",
  "FAILED",
  "REFUNDED",
];

function pad2(value) {
  return String(value).padStart(2, "0");
}

/** One waste category line on a (multi-category) customer pickup request. */
const requestItemSchema = new mongoose.Schema(
  {
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
      required: true,
    },
    // Snapshot of the category name/price at booking time.
    categoryName: { type: String, trim: true, default: "" },
    estimatedWeightKg: {
      type: Number,
      default: 0,
      min: [0, "Estimated weight cannot be negative"],
    },
    // Recorded by the operator at collection time.
    actualWeightKg: {
      type: Number,
      min: [0, "Actual weight cannot be negative"],
    },
    unitPriceSnapshot: {
      type: Number,
      default: 0,
      min: [0, "Unit price cannot be negative"],
    },
    estimatedPrice: {
      type: Number,
      default: 0,
      min: [0, "Estimated price cannot be negative"],
    },
    description: { type: String, trim: true, default: "" },
    imageUrl: { type: String, trim: true, default: "" },
  },
  { _id: false }
);

const collectionRequestSchema = new mongoose.Schema(
  {
    // Auto-generated on create, e.g. REQ-20261230-4821 (unique).
    requestNumber: {
      type: String,
      unique: true,
      trim: true,
      index: true,
    },
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    // Snapshot of customer display info at booking time.
    customerName: { type: String, trim: true, default: "" },
    customerPhone: { type: String, trim: true, default: "" },
    area: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Area",
      required: true,
      index: true,
    },
    address: {
      type: String,
      required: [true, "Pickup address is required"],
      trim: true,
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
      required: true,
      index: true,
    },
    estimatedWeightKg: {
      type: Number,
      default: 0,
      min: [0, "Estimated weight cannot be negative"],
    },
    estimatedPrice: {
      type: Number,
      default: 0,
      min: [0, "Estimated price cannot be negative"],
    },
    // Multi-category customer requests: per-category lines with price
    // snapshots. Top-level category/estimatedWeightKg/estimatedPrice above
    // mirror the first item / totals so existing admin tooling keeps working.
    items: {
      type: [requestItemSchema],
      default: [],
    },
    preferredDate: {
      type: Date,
    },
    preferredTimeSlot: {
      type: String,
      trim: true,
      default: "",
    },
    instructions: {
      type: String,
      trim: true,
      default: "",
    },
    // Recorded at collection time (used by admin overview waste totals).
    actualWeightKg: {
      type: Number,
      min: [0, "Actual weight cannot be negative"],
    },
    // Final fee confirmed at/after collection (falls back to the estimate).
    finalPrice: {
      type: Number,
      min: [0, "Final price cannot be negative"],
    },
    // Operator/collection notes recorded after pickup.
    collectionNotes: {
      type: String,
      trim: true,
      default: "",
    },
    // Operator-confirmed pickup schedule + collection proof/date.
    scheduledDate: {
      type: Date,
    },
    scheduledTimeSlot: {
      type: String,
      trim: true,
      default: "",
    },
    collectionDate: {
      type: Date,
    },
    collectionProofImageUrl: {
      type: String,
      trim: true,
      default: "",
    },
    // Assigned operator (a User with role "operator"), once approved/assigned.
    operator: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },
    status: {
      type: String,
      enum: REQUEST_STATUSES,
      default: "PENDING",
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: PAYMENT_STATUSES,
      default: "UNPAID",
      index: true,
    },
    rejectionReason: {
      type: String,
      trim: true,
      default: "",
    },
    // Set by downstream collection/payment flows; blocks hard deletion.
    hasCollectionRecord: {
      type: Boolean,
      default: false,
    },
    hasPaymentRecord: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

// Auto-generate a human-friendly request number if one wasn't supplied.
collectionRequestSchema.pre("validate", function generateRequestNumber(next) {
  if (!this.requestNumber) {
    const now = new Date();
    const datePart = `${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}`;
    const suffix = Math.floor(1000 + Math.random() * 9000);
    this.requestNumber = `REQ-${datePart}-${suffix}`;
  }
  next();
});

export default mongoose.models.CollectionRequest ||
  mongoose.model("CollectionRequest", collectionRequestSchema);
