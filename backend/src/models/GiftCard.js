const mongoose = require("mongoose");
const encryptedField = require("../security/encryptedField");
const { makeCodeLookup } = require("../security/dataProtection");

const placeOf = (field) => (giftCard) => `GiftCard:${giftCard._id}:${field}`;

const giftCardSchema = new mongoose.Schema(
  {
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    recipientName: encryptedField(placeOf("recipientName"), { required: true }),

    recipientEmail: encryptedField(placeOf("recipientEmail"), {
      required: true,
      lowercase: true,
    }),

    amount: {
      type: Number,
      required: true,
      min: 5,
      max: 200,
    },

    balance: {
      type: Number,
      required: true,
      min: 0,
    },

    message: encryptedField(placeOf("message"), { default: "" }),

    // the code works like money, so it is encrypted too
    code: encryptedField(placeOf("code"), { required: true }),
    // secret fingerprint of the code, used to find the gift card
    codeLookup: { type: String, unique: true, sparse: true },

    status: {
      type: String,
      enum: ["active", "used", "disabled", "expired"],
      default: "active",
    },
  },
  {
    timestamps: true,
    toJSON: {
      getters: true,
      virtuals: false,
      transform: (doc, result) => {
        delete result.codeLookup; // never leaves the server
        return result;
      },
    },
  }
);

giftCardSchema.pre("save", function () {
  if (this.isModified("code")) this.codeLookup = makeCodeLookup(this.code);
});

giftCardSchema.statics.findByCode = function (code) {
  return this.findOne({ codeLookup: makeCodeLookup(code) });
};

module.exports = mongoose.model("GiftCard", giftCardSchema);