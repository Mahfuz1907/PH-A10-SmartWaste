// Ensure env vars (MONGODB_URI) are loaded before this module is used,
// even when db.js is imported directly without going through api/server.js.
import "./env.js";

import mongoose from "mongoose";

let cached = globalThis.__mongooseCache;
if (!cached) {
  cached = globalThis.__mongooseCache = { conn: null, promise: null };
}

export default async function connectDB() {
  if (cached.conn) return cached.conn;

  if (!cached.promise) {
    const uri = process.env.MONGODB_URI;
    if (!uri) {
      throw new Error(
        "MONGODB_URI is not defined (checked .env/.env.local — copy .env.example to .env.local and set MONGODB_URI)"
      );
    }
    cached.promise = mongoose.connect(uri).then((m) => m);
  }

  cached.conn = await cached.promise;
  return cached.conn;
}
