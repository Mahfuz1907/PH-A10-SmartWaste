import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    // Primary credential field (used for admin-created operator accounts).
    // Hashed by the pre-save hook below; never returned by default.
    password: { type: String, select: false },
    // Legacy scaffold field kept for compatibility; also never selected by default.
    passwordHash: { type: String, select: false },
    role: {
      type: String,
      enum: ["customer", "operator", "admin"],
      default: "customer",
      index: true,
    },
    phone: { type: String, trim: true },
    avatarUrl: { type: String },
    area: { type: mongoose.Schema.Types.ObjectId, ref: "Area" },
    isActive: { type: Boolean, default: true },
    // True when an admin set a temporary password the user must change.
    mustChangePassword: { type: Boolean, default: false },
  },
  {
    collection: "user",
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// `fullName` is an alias for `name` (the operators API/UI uses fullName).
userSchema
  .virtual("fullName")
  .get(function getFullName() {
    return this.name;
  })
  .set(function setFullName(value) {
    this.name = value;
  });

// Hash a newly set password before saving. Query updates
// (findOneAndUpdate) bypass save hooks, so callers must hash manually there.
userSchema.pre("save", async function hashPassword(next) {
  if (!this.isModified("password") || !this.password) return next();
  if (/^\$2[aby]\$\d{2}\$/.test(this.password)) return next();
  this.password = await bcrypt.hash(this.password, 10);
  return next();
});

export default mongoose.models.User || mongoose.model("User", userSchema);
