const express = require("express");
const {
  sendMessage,
  replyMessage,
  getMyChats,
  getSingleChat,
} = require("../controllers/chatController");

const { isLoggedIn, authorizeRoles } = require("../middlewares/authMiddleware");

const router = express.Router();

router.post("/send", isLoggedIn, authorizeRoles("customer"), sendMessage);
router.post("/:chatId/reply", isLoggedIn, authorizeRoles("seller"), replyMessage);
router.get("/my-chats", isLoggedIn, getMyChats);
router.get("/:chatId", isLoggedIn, getSingleChat);

module.exports = router;