const Chat = require("../models/Chat");
const Product = require("../models/Product");
const checkText = require("../utils/checkText");

const MESSAGE_LIMIT = 500;

// clone: each message gets its own copy of the sender,
// or the same name would be decrypted more than once
const messageSenders = {
  path: "messages.sender",
  select: "name role",
  options: { clone: true },
};

const sendMessage = async (req, res, next) => {
  try {
    const { productId, text } = req.body;

    const problem = checkText(text, "Message", MESSAGE_LIMIT);
    if (problem) return res.status(400).json({ message: problem });

    if (typeof productId !== "string") {
      return res.status(400).json({ message: "Product is required" });
    }

    const product = await Product.findById(productId);

    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    const customerId = req.user._id;
    const sellerId = product.seller;

    if (customerId.toString() === sellerId.toString()) {
      return res.status(400).json({ message: "Seller cannot chat with own product" });
    }

    let chat = await Chat.findOne({
      customer: customerId,
      seller: sellerId,
      product: productId,
    });

    if (!chat) {
      chat = await Chat.create({
        customer: customerId,
        seller: sellerId,
        product: productId,
        messages: [],
      });
    }

    chat.messages.push({
      sender: customerId,
      text,
    });

    await chat.save();

    const fullChat = await Chat.findById(chat._id)
      .populate("customer", "name")
      .populate("seller", "name")
      .populate("product", "name price")
      .populate(messageSenders);

    res.status(201).json({
      message: "Message sent successfully",
      chat: fullChat,
    });
  } catch (error) {
    next(error);
  }
};

const replyMessage = async (req, res, next) => {
  try {
    const { chatId } = req.params;
    const { text } = req.body;

    const problem = checkText(text, "Message", MESSAGE_LIMIT);
    if (problem) return res.status(400).json({ message: problem });

    const chat = await Chat.findById(chatId);

    if (!chat) {
      return res.status(404).json({ message: "Chat not found" });
    }

    if (chat.seller.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "You can reply only to your own chats" });
    }

    chat.messages.push({
      sender: req.user._id,
      text,
    });

    await chat.save();

    const fullChat = await Chat.findById(chat._id)
      .populate("customer", "name")
      .populate("seller", "name")
      .populate("product", "name price")
      .populate(messageSenders);

    res.status(200).json({
      message: "Reply sent successfully",
      chat: fullChat,
    });
  } catch (error) {
    next(error);
  }
};

const getMyChats = async (req, res, next) => {
  try {
    let filter = {};

    if (req.user.role === "customer") {
      filter.customer = req.user._id;
    } else if (req.user.role === "seller") {
      filter.seller = req.user._id;
    } else {
      return res.status(403).json({ message: "Only customer or seller can view chats" });
    }

    // the list shows only the last message, so the others are not decrypted here
    const chats = await Chat.find(filter)
      .slice("messages", -1)
      .populate("customer", "name")
      .populate("seller", "name")
      .populate("product", "name price")
      .populate(messageSenders)
      .sort({ updatedAt: -1 });

    res.status(200).json(chats);
  } catch (error) {
    next(error);
  }
};

const getSingleChat = async (req, res, next) => {
  try {
    const { chatId } = req.params;

    const chat = await Chat.findById(chatId)
      .populate("customer", "name")
      .populate("seller", "name")
      .populate("product", "name price")
      .populate(messageSenders);

    if (!chat) {
      return res.status(404).json({ message: "Chat not found" });
    }

    const userId = req.user._id.toString();

    if (
      chat.customer._id.toString() !== userId &&
      chat.seller._id.toString() !== userId
    ) {
      return res.status(403).json({ message: "You cannot view this chat" });
    }

    res.status(200).json(chat);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  sendMessage,
  replyMessage,
  getMyChats,
  getSingleChat,
};