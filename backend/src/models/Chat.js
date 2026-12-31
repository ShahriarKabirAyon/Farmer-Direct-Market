const mongoose = require("mongoose");
const encryptedField = require("../security/encryptedField");

// The sender is part of the seal, so nobody can change who wrote a message
const placeOfMessage = (message) => {
  const sender = message.populated("sender") || message.sender;
  if (!sender) throw new Error("Set the sender before the text");
  return `Message:${message._id}:${sender}:text`;
};

const messageSchema = new mongoose.Schema(
  {
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    text: encryptedField(placeOfMessage, { required: true }),
  },
  { timestamps: true }
);

const chatSchema = new mongoose.Schema(
  {
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    seller: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },
    messages: [messageSchema],
  },
  { timestamps: true, toJSON: { getters: true, virtuals: false } }
);

module.exports = mongoose.model("Chat", chatSchema);