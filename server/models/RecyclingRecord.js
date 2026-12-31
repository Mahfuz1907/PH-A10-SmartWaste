import mongoose from "mongoose";

export const RECYCLING_RECORD_STATUSES = ["PENDING", "PROCESSED"];

const recyclingRecordSchema = new mongoose.Schema(
  {
    operator: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    request: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "CollectionRequest",
      required: true,
      index: true,
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
      required: true,
    },
    actualWeight: {
      type: Number,
      required: true,
      min: [0, "Actual weight cannot be negative"],
    },
    recyclableWeight: {
      type: Number,
      required: true,
      min: [0, "Recyclable weight cannot be negative"],
    },
    nonRecyclableWeight: {
      type: Number,
      required: true,
      min: [0, "Non-recyclable weight cannot be negative"],
    },
    recyclingCenter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "RecyclingCenter",
      default: null,
    },
    notes: {
      type: String,
      trim: true,
      default: "",
    },
    status: {
      type: String,
      enum: RECYCLING_RECORD_STATUSES,
      default: "PENDING",
      index: true,
    },
  },
  { timestamps: true }
);

// One processing record per category per request.
recyclingRecordSchema.index({ request: 1, category: 1 }, { unique: true });

export default mongoose.models.RecyclingRecord ||
  mongoose.model("RecyclingRecord", recyclingRecordSchema);
