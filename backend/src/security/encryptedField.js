const { protect, readProtected } = require("./dataProtection");

// A text field for a Mongoose model. It is encrypted with ECC when it is set
// and decrypted when it is read, so the controllers can use it like normal text.
// placeOf(row) says where the text belongs. It is part of the seal.
const encryptedField = (placeOf, { lowercase = false, ...options } = {}) => ({
  type: String,
  ...options,
  set(value) {
    if (value === null || value === undefined) return value;

    let text = String(value).trim();
    if (lowercase) text = text.toLowerCase();
    if (text === "") return "";
    return protect(text, "content", placeOf(this));
  },
  get(saved) {
    if (!saved) return saved;
    return readProtected(saved, placeOf(this));
  },
});

module.exports = encryptedField;
