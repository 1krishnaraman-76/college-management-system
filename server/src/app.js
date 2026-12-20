import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import cookieParser from "cookie-parser";

import { env } from "./config/env.js";
import apiRoutes from "./routes/index.js";
import { notFound } from "./middleware/notFound.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { apiRateLimiter } from "./middleware/rateLimiters.js";
import { ApiResponse } from "./utils/ApiResponse.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

// Trust reverse proxies (Render, Railway, Nginx, Cloudflare) for accurate IPs
app.set("trust proxy", 1);

// Security HTTP headers
app.use(
  helmet({
    contentSecurityPolicy: env.SERVE_CLIENT ? false : undefined,
  })
);

// CORS configuration allowing credentials (HTTP-only cookies) from allowed frontend origins
const allowedOrigins = env.CLIENT_URL.split(",")
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  })
);

// General API rate limiter
app.use(env.API_PREFIX, apiRateLimiter);

// Request body & cookie parsers
app.use(express.json({ limit: "10kb" }));
app.use(express.urlencoded({ extended: true, limit: "10kb" }));
app.use(cookieParser());

// Development request logging
if (env.NODE_ENV === "development") {
  app.use(morgan("dev"));
}

// Versioned REST API routes
app.use(env.API_PREFIX, apiRoutes);

// Optional single-server deployment: serve built React SPA from client/dist
const clientDistDir = path.resolve(__dirname, "../../client/dist");
if (env.SERVE_CLIENT && fs.existsSync(clientDistDir)) {
  app.use(express.static(clientDistDir));
  app.get("*", (req, res, next) => {
    if (req.path.startsWith(env.API_PREFIX)) {
      return next();
    }
    return res.sendFile(path.join(clientDistDir, "index.html"));
  });
} else {
  app.get("/", (_req, res) => {
    res
      .status(200)
      .json(
        new ApiResponse(200, `${env.APP_NAME} Backend`, {
          healthEndpoint: `${env.API_PREFIX}/health`,
        })
      );
  });
}

// 404 & global error handlers
app.use(notFound);
app.use(errorHandler);

export default app;
