import bcrypt from "bcryptjs";

import User from "../models/User.js";

/**
 * Email/password login against the unified User model (collection: "user").
 * NOTE: currently not mounted in api/routes/index.js — the active login flow
 * is Better Auth via the Next.js /api/auth/* routes. Kept using the User
 * model so it can be wired up consistently if/when needed.
 */
export async function loginOperator(req, res, next) {
  try {
    const { email, password } = req.body ?? {};

    if (!email?.trim() || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
    }

    const user = await User.findOne({
      email: email.trim().toLowerCase(),
    }).select("+password");

    if (!user) {
      // TEMP: temporary login-failure logging — remove after debugging.
      console.error(
        `[login] Failed login attempt: user not found for email "${email.trim().toLowerCase()}"`
      );
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    if (user.isActive === false) {
      // TEMP: temporary login-failure logging — remove after debugging.
      console.error(
        `[login] Failed login attempt: account deactivated for email "${user.email}" (userId: ${user._id})`
      );
      return res.status(403).json({
        success: false,
        message: "Your account is deactivated",
      });
    }

    // Accounts without a local password (e.g. Better Auth-managed users) cannot use this login.
    if (!user.password) {
      // TEMP: temporary login-failure logging — remove after debugging.
      console.error(
        `[login] Failed login attempt: no local password set for email "${user.email}" (userId: ${user._id})`
      );
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    const isPasswordMatch = await bcrypt.compare(password, user.password);
    if (!isPasswordMatch) {
      // TEMP: temporary login-failure logging — remove after debugging.
      console.error(
        `[login] Failed login attempt: password mismatch for email "${user.email}" (userId: ${user._id})`
      );
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    return res.status(200).json({
      success: true,
      user: {
        id: user._id,
        fullName: user.fullName || user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        mustChangePassword: user.mustChangePassword,
      },
    });
  } catch (error) {
    return next(error);
  }
}
