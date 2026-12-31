const express = require("express");
const { isLoggedIn } = require("../middlewares/authMiddleware");
const authorizeRoles = require("../middlewares/roleMiddleware");
const {
  updateStatus,
  getStatus,
} = require("../controllers/orderStatusController");

const router = express.Router();

router.post("/update", isLoggedIn, authorizeRoles("admin"), updateStatus);
router.get("/:orderId", isLoggedIn, getStatus);

module.exports = router;