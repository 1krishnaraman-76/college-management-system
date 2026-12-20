import app from "./app.js";
import { env } from "./config/env.js";

const server = app.listen(env.PORT, () => {
  console.log(
    `[${env.APP_NAME}] Server running in ${env.NODE_ENV} mode on http://localhost:${env.PORT}`
  );
  console.log(
    `Health check: http://localhost:${env.PORT}${env.API_PREFIX}/health`
  );
});

// Graceful shutdown handlers
function shutdown(signal) {
  console.log(`\n${signal} received. Closing HTTP server...`);
  server.close(() => {
    console.log("HTTP server closed.");
    process.exit(0);
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
