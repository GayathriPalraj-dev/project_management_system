const mongoose = require("mongoose");
const app = require("./app");
const config = require("./config");
mongoose
  .connect(config.mongoUri)
  .then(() =>
    app.listen(config.port, () =>
      console.log(`OpsFlow API listening on ${config.port}`),
    ),
  )
  .catch((err) => {
    console.error("Database connection failed", err);
    process.exit(1);
  });
