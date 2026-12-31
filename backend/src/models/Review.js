const mongoose = require("mongoose");
const encryptedField = require("../security/encryptedField");

const showDecrypted = { getters: true, virtuals: false };

const sellerReplySchema = new mongoose.Schema(
  {
    text: encryptedField((reply) => `Review:${reply.parent()._id}:sellerReply`),

    repliedAt: {
      type: Date,
    },
  },
  { _id: false, toJSON: showDecrypted }
);

const reviewSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },

    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
    },

    comment: encryptedField((review) => `Review:${review._id}:comment`, { required: true }),

    sellerReply: {
      type: sellerReplySchema,
      default: null,
    },
  },
  { timestamps: true, toJSON: showDecrypted }
);

reviewSchema.index({ product: 1, user: 1 }, { unique: true });

module.exports = mongoose.model("Review", reviewSchema);
