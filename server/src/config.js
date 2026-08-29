const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../../.env") });
const config = {
  port: Number(process.env.PORT || 5000),
  mongoUri: process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/opsflow",
  jwtSecret: process.env.JWT_SECRET || "development-only-secret-change-me",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "8h",
  clientUrl: process.env.CLIENT_URL || "http://localhost:5173",
  isProduction: process.env.NODE_ENV === "production",
};
if (config.isProduction && config.jwtSecret.includes("development-only"))
  throw new Error("JWT_SECRET is required in production");
module.exports = config;
