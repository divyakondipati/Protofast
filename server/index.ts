import "dotenv/config";
import express from "express";
import cors from "cors";
import { handleDemo } from "./routes/demo";
import { handleVolumeCalculation } from "./routes/volume";
import {
  handleSignUp,
  handleSignIn,
  handleSendOTP,
  handleVerifyOTP,
  handleSignOut,
  handleGetProfile
} from "./routes/auth";

export function createServer() {
  const app = express();

  // Middleware
  app.use(cors());
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // Example API routes
  app.get("/api/ping", (_req, res) => {
    const ping = process.env.PING_MESSAGE ?? "ping";
    res.json({ message: ping });
  });

  app.get("/api/demo", handleDemo);
  app.post("/api/calculate-volume", handleVolumeCalculation);

  return app;
}
