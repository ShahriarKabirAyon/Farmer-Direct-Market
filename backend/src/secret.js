const path = require("path");
require("dotenv").config({
  path: path.join(__dirname, "../.env"),
});

const serverPort = process.env.SERVER_PORT || 5000;
const mongodburl = process.env.MONGODB_URI;
const frontendUrl = process.env.FRONTEND_URL || "http://localhost:5173";
const defaultimagePath =
  process.env.DEFAULT_IMAGE_PATH || "/images/default.jpg";

module.exports = {
  serverPort,
  mongodburl,
  frontendUrl,
  defaultimagePath,
};