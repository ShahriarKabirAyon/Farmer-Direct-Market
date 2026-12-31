const { Schema, model } = require("mongoose");

// One row = one logged-in browser. The real token is only in the browser's cookie.
const sessionSchema = new Schema({
  tokenHash: { type: String, required: true, unique: true },
  user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  browserHash: { type: String, required: true },
  lastUsedAt: { type: Date, required: true },
  expiresAt: { type: Date, required: true, expires: 0 }, // MongoDB deletes old rows itself
  seal: { type: String, required: true }, // HMAC, so nobody can add a fake session row
});

module.exports = model("Session", sessionSchema);
