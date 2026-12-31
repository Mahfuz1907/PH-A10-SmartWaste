// Load .env / .env.local BEFORE any DB or route module is evaluated.
import "./config/env.js";

import express from "express";
import cors from "cors";

import connectDB from "./config/db.js";
import routes from "./routes/index.js";
import { notFound, errorHandler } from "./middleware/errorHandler.js";

const app = express();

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

app.use(async (req, res, next) => {
  if (req.path === "/health" || req.path === "/api/health") return next();
  try {
    await connectDB();
    next();
  } catch (error) {
    next(error);
  }
});

app.get("/", (req, res) => {
  res.send("hello smart waste");
});

app.use("/api", routes);

app.use(notFound);
app.use(errorHandler);

// Only listen outside Vercel (local development). On Vercel the exported
// app is used as a serverless function (see api/index.js + vercel.json).
if (!process.env.VERCEL) {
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

export default app;
