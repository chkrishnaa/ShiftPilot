import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import api from "./routes/api.js";
import { errorHandler, notFound } from "./middleware/error.js";

dotenv.config();

export function createApp() {
  const app = express();
  const origins = (process.env.CORS_ORIGINS || "http://localhost:5173").split(",").map((value) => value.trim());
  app.use(cors({ origin: origins, credentials: true }));
  app.use(express.json({ limit: "2mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ success: true, data: { status: "ok", product: "ShiftPilot" } });
  });

  app.use("/api", api);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
