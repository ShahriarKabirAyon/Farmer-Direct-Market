const isPhone = require("../utils/checkPhone");
const isEmail = require("../utils/checkEmail");
const { checkPassword } = require("../security/passwordHash");
const User = require("../models/User");
const { endAllSessions } = require("../security/sessions");

const isText = (value) => typeof value === "string" && value.trim() !== "";

const getMyProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select("-password");
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    res.status(200).json(user);
  } catch (error) {
    next(error);
  }
};

// Updates only the logged-in user's own profile.
// The id comes from the login session, and role or ban status cannot be changed here.
const updateMyProfile = async (req, res, next) => {
  try {
    const { name, email, phone, currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id);

    if (!isText(name) || !isText(email)) {
      return res.status(400).json({ message: "Name and email are required" });
    }

    const newPhone = typeof phone === "string" ? phone.trim() : "";
    if (newPhone && !isPhone(newPhone)) {
      return res.status(400).json({ message: "Phone number is not valid" });
    }

    const newEmail = email.trim().toLowerCase();
    const emailChanged = newEmail !== user.email;
    const wantsNewPassword = isText(newPassword);

    // changing the email or password needs the current password
    if (emailChanged || wantsNewPassword) {
      if (!checkPassword(currentPassword, user.password)) {
        return res.status(400).json({ message: "Current password is wrong" });
      }
    }

    if (emailChanged) {
      if (!isEmail(newEmail)) {
        return res.status(400).json({ message: "Email is not valid" });
      }
      if (await User.findByEmail(newEmail)) {
        return res.status(400).json({ message: "This email is already used" });
      }
      user.email = newEmail;
    }

    if (wantsNewPassword) {
      if (newPassword.length < 8) {
        return res.status(400).json({ message: "New password must be at least 8 characters" });
      }
      user.password = newPassword;
    }

    // name, email and phone are encrypted by the User model
    user.name = name;
    user.phone = newPhone;
    await user.save();

    // a thief who is still logged in somewhere else is logged out now
    if (emailChanged || wantsNewPassword) await endAllSessions(user._id, req.session);

    res.status(200).json({ message: "Profile updated successfully", user });
  } catch (error) {
    next(error);
  }
};

const getAllUsers = async (req, res, next) => {
  try {
    const users = await User.find().select("-password").sort({ createdAt: -1 });
    res.status(200).json(users);
  } catch (error) {
    next(error);
  }
};

const banUser = async (req, res, next) => {
  try {
    const { userId } = req.params;

    if (req.user._id.toString() === userId) {
      return res.status(400).json({ message: "You cannot ban your own account" });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    if (user.role === "admin") {
      return res.status(400).json({ message: "Admin accounts cannot be banned" });
    }

    // never save a changed account: it would get a new, good seal
    if (!user.isAccountGenuine()) {
      return res.status(409).json({ message: "This account was changed outside the app" });
    }

    user.isBanned = true;
    await user.save();
    await endAllSessions(user._id);

    res.status(200).json({ message: "User banned successfully" });
  } catch (error) {
    next(error);
  }
};

const unbanUser = async (req, res, next) => {
  try {
    const { userId } = req.params;

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    // never save a changed account: it would get a new, good seal
    if (!user.isAccountGenuine()) {
      return res.status(409).json({ message: "This account was changed outside the app" });
    }

    user.isBanned = false;
    await user.save();

    res.status(200).json({ message: "User unbanned successfully" });
  } catch (error) {
    next(error);
  }
};
const applyReferralCode = async (req, res) => {
    const { code } = req.body;

    if (!isText(code)) {
        return res.status(400).json({ message: "Referral code is required" });
    }

    const user = await User.findById(req.user._id);

    if (user.usedReferral) {
        return res.status(400).json({ message: "Referral already used" });
    }

    const referrer = await User.findOne({ referralCode: code.trim().toUpperCase() });

    if (!referrer) {
        return res.status(404).json({ message: "Invalid referral code" });
    }

    if (referrer._id.toString() === user._id.toString()) {
        return res.status(400).json({ message: "Cannot use your own code" });
    }

    // never add to a wallet that someone changed in the database
    if (!(await User.isRowGenuine(user._id)) || !(await User.isRowGenuine(referrer._id))) {
        return res.status(409).json({ message: "Wallet data was changed outside the app" });
    }

    // Give 5% to referred user
    user.walletDiscount += 5;
    user.usedReferral = true;
    user.referredBy = code;

    // Give 10% to referrer (only once)
    if (!referrer.hasReferred) {
        referrer.walletDiscount += 10;
        referrer.hasReferred = true;
    }

    await user.save();
    await referrer.save();

    res.json({ message: "Referral applied successfully" });
};
module.exports = {
  getMyProfile,
  updateMyProfile,
  getAllUsers,
  banUser,
  unbanUser,
  applyReferralCode,
};
