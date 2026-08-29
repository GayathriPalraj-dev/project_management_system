const express = require("express");
const path = require("path");
const cors = require("cors");
const helmet = require("helmet");
const compression = require("compression");
const morgan = require("morgan");
const config = require("./config");
const { errorHandler } = require("./utils");
function sanitizeObject(value) {
  if (Array.isArray(value)) return value.map(sanitizeObject);
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value)
        .filter(([key]) => !key.startsWith("$") && !key.includes("."))
        .map(([key, item]) => [key, sanitizeObject(item)]),
    );
  return value;
}
const app = express();
app.disable("x-powered-by");
app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(cors({ origin: config.clientUrl.split(",").map((x) => x.trim()) }));
app.use(compression());
app.use(express.json({ limit: "1mb" }));
app.use((req, res, next) => {
  if (req.body) req.body = sanitizeObject(req.body);
  next();
});
if (!config.isProduction) app.use(morgan("dev"));
app.get("/api/health", (req, res) =>
  res.json({ status: "ok", timestamp: new Date().toISOString() }),
);
app.use("/api/auth", require("./routes/auth"));
app.use("/api/projects", require("./routes/projects"));
app.use("/api/tasks", require("./routes/tasks"));
app.use("/api/dashboard", require("./routes/dashboard"));
if (config.isProduction) {
  const client = path.join(__dirname, "../../client/dist");
  app.use(express.static(client));
  app.get("/{*splat}", (req, res) =>
    res.sendFile(path.join(client, "index.html")),
  );
}
app.use((req, res) => res.status(404).json({ message: "Route not found" }));
app.use(errorHandler);
module.exports = app;
