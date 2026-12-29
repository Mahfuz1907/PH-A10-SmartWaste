const express = require("express");
const cors = require("cors");
require("dotenv").config({ path: process.env.DOTENV_PATH || undefined });

const connectDB = require("./config/db");
const routes = require("./routes");
const { notFound, errorHandler } = require("./middleware/errorHandler");

const app = express();

// Middleware
app.use(
  cors({
    origin:
      process.env.CLIENT_URL ||
      process.env.FRONTEND_URL ||
      "http://localhost:3000",
    credentials: true,
  }),
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Connect to MongoDB lazily (safe for Vercel serverless cold starts and for /api/health).
// connectDB() caches its promise, so this runs once per instance.
app.use(async (req, res, next) => {
  if (req.path === "/health" || req.path === "/api/health") return next();
  try {
    await connectDB();
    next();
  } catch (error) {
    next(error);
  }
});

// Routes (includes GET /api/health -> { status: "ok" })
app.use("/api", routes);

// 404 + centralised error handling
app.use(notFound);
app.use(errorHandler);

// Only listen when run directly (`node api/server.js` / `npm run server`).
// On Vercel, `require.main` is not this module, so the exported app is used as a serverless handler.
if (require.main === module) {
  const PORT = process.env.PORT || 5000;
  connectDB()
    .then(() => console.log("MongoDB connection attempted"))
    .catch((error) =>
      console.error("MongoDB connection failed:", error.message),
    )
    .finally(() => {
      app.listen(PORT, () => {
        console.log(`API server running on http://localhost:${PORT}`);
      });
    });
}

module.exports = app;
module.exports.default = app;
