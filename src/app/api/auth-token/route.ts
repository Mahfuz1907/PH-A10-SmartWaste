import { headers } from "next/headers";
import { NextResponse } from "next/server";
import jwt from "jsonwebtoken";

import { auth } from "@/lib/auth";

export const dynamic = "force-dynamic";

/**
 * Issue a short-lived-ish JWT for the current Better Auth session so the
 * separate Express API can authenticate via `Authorization: Bearer <token>`
 * without forwarding cookies on every request. Signed server-side with
 * JWT_SECRET (falling back to BETTER_AUTH_SECRET).
 */
export async function GET() {
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user) {
      return NextResponse.json(
        { success: false, message: "Not authenticated" },
        { status: 401 }
      );
    }

    const secret = process.env.JWT_SECRET || process.env.BETTER_AUTH_SECRET;
    if (!secret) {
      return NextResponse.json(
        { success: false, message: "Token signing secret is not configured" },
        { status: 500 }
      );
    }

    const user = session.user as typeof session.user & {
      role?: string;
      isActive?: boolean;
      phone?: string;
    };

    const token = jwt.sign(
      {
        sub: user.id,
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role || "customer",
        isActive: user.isActive !== false,
        avatarUrl: user.image,
      },
      secret,
      {
        expiresIn: (process.env.JWT_EXPIRES_IN || "7d") as jwt.SignOptions["expiresIn"],
      }
    );

    return NextResponse.json({ success: true, data: { token } });
  } catch (error) {
    console.error("Failed to issue session token:", error);
    return NextResponse.json(
      { success: false, message: "Failed to issue session token" },
      { status: 500 }
    );
  }
}
