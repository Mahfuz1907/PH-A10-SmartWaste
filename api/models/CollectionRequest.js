import mongoose from "mongoose";

export const REQUEST_STATUSES = [
  "PENDING",
  "APPROVED",
  "REJECTED",
  "IN_PROGRESS",
  "COMPLETED",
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
