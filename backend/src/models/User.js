const { Schema, model } = require("mongoose");
const { hashPassword } = require("../security/passwordHash");
const {
  protect,
  readProtected,
  makeSeal,
  checkSeal,
  makeEmailLookup,
  listEmailLookups,
} = require("../security/dataProtection");
const addRowSeal = require("../security/rowSeal");

// A text field that is encrypted when it is set and decrypted when it is read.
// The rest of the app can keep using user.name and user.email as before.
const encryptedField = (field, options = {}) => ({
  type: String,
  ...options,
  set(value) {
    if (value === null || value === undefined || value === "") return value;
    if (!this || !this._id) throw new Error(`Cannot encrypt ${field} here`);

    let text = String(value).trim();
    if (field === "email") text = text.toLowerCase();
    if (text === "") return "";
    return protect(text, "user", `User:${this._id}:${field}`);
  },
  get(saved) {
    if (!saved) return saved;
    return readProtected(saved, `User:${this._id}:${field}`);
  },
});

const userSchema = new Schema(
  {
    name: encryptedField("name", { required: true }),
    email: encryptedField("email", { required: true }),
    phone: encryptedField("phone", { default: "" }),
    // secret fingerprint of the email, used to find the user at login
    emailLookup: { type: String, unique: true, sparse: true },
    password: {
      type: String,
      required: true,
      set: hashPassword, // a random salt is added inside
    },
    role: {
      type: String,
      enum: ["admin", "seller", "customer"],
      default: "customer",
    },
    sellerVerified: {
      type: Boolean,
      default: false,
    },
    isBanned: {
      type: Boolean,
      default: false,
    },
    // seal over password, role, sellerVerified, isBanned and twoStepEnabled
    accountSeal: { type: String, default: "" },
    // two-step login: the secret shared with the phone app, encrypted with RSA
    twoStepSecret: encryptedField("twoStepSecret"),
    twoStepEnabled: { type: Boolean, default: false },
    lastCodeStep: { type: Number }, // so the same code cannot be used twice
    referralCode: { type: String, unique: true },
    hasReferred: { type: Boolean, default: false }, // can refer only once
    referredBy: { type: String, default: null }, // store code used
    walletDiscount: { type: Number, default: 0 }, // saved discount %
    usedReferral: { type: Boolean, default: false }, // one-time usage
  },
  {
    timestamps: true,
    toJSON: {
      getters: true,
      virtuals: false,
      // these never leave the server
      transform: (doc, result) => {
        delete result.password;
        delete result.emailLookup;
        delete result.accountSeal;
        delete result.walletSeal;
        delete result.twoStepSecret;
        delete result.lastCodeStep;
        return result;
      },
    },
  }
);

const accountText = (user) =>
  [
    "account",
    user._id,
    user.password,
    user.role,
    Boolean(user.sellerVerified),
    Boolean(user.isBanned),
    // added only when it is on, so the seals of older accounts stay correct
    ...(user.twoStepEnabled ? ["two-step"] : []),
  ].join("|");

userSchema.pre("save", function () {
  if (this.isModified("email")) {
    this.emailLookup = makeEmailLookup(this.email);
  }

  const sealedFields = ["password", "role", "sellerVerified", "isBanned", "twoStepEnabled"];
  if (this.isNew || sealedFields.some((field) => this.isModified(field))) {
    if (!this.password) throw new Error("Load the full user before changing it");
    this.accountSeal = makeSeal(accountText(this));
  }
});

// The discount works like money, so it has its own seal
addRowSeal(userSchema, {
  sealField: "walletSeal",
  fields: ["walletDiscount", "usedReferral", "hasReferred"],
  textOf: (user) =>
    [
      "wallet",
      user._id,
      user.walletDiscount ?? 0,
      Boolean(user.usedReferral),
      Boolean(user.hasReferred),
    ].join("|"),
});

// false when someone changed the password or role directly in the database
userSchema.methods.isAccountGenuine = function () {
  return checkSeal(accountText(this), this.accountSeal);
};

userSchema.statics.findByEmail = function (email) {
  return this.findOne({ emailLookup: { $in: listEmailLookups(email) } });
};

const User = model("User", userSchema);

module.exports = User;
module.exports.accountText = accountText;
