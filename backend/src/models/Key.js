const { Schema, model } = require("mongoose");
 
// One row = one version of one key. Secret parts are saved only in encrypted form.
const keySchema = new Schema(
  {
    purpose: {
      type: String,
      enum: ["user", "content", "mac", "lookup"],
      required: true,
    },
    version: { type: Number, required: true },
    algorithm: { type: String, enum: ["RSA", "ECC", "HMAC"], required: true },
    publicKey: { type: String, default: "" }, // not secret
    encryptedSecret: { type: String, required: true }, // locked with the master key
    seal: { type: String, required: true }, // HMAC, shows if someone changed this row
  },
  { timestamps: true }
);
 
keySchema.index({ purpose: 1, version: 1 }, { unique: true });
 
module.exports = model("Key", keySchema);
 