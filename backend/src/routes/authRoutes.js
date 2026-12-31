const express = require("express");
const {
  register,
  login,
  loginWithCode,
  logout,
  logoutEverywhere,
} = require("../controllers/authcontroller");
const { isLoggedIn } = require("../middlewares/authMiddleware");

const router = express.Router();

router.post("/register", register);
router.post("/login", login);
router.post("/login/code", loginWithCode);
router.post("/logout", logout);
router.post("/logout-everywhere", isLoggedIn, logoutEverywhere);

module.exports = router;
