const { randomBytes } = require("crypto");
const User = require("../models/User");
const isPhone = require("../utils/checkPhone");
const isEmail = require("../utils/checkEmail");
const createLimiter = require("../security/attempts");
const { hashPassword, checkPassword } = require("../security/passwordHash");
const { createSecret } = require("../security/totp");
const { createLoginTicket, readLoginTicket } = require("../security/loginTicket");
const { startSession, endSession, endAllSessions } = require("../security/sessions");
const { checkCode } = require("../security/twoStep");

// 5 wrong passwords for one email from one address, then wait 15 minutes
const passwordTries = createLimiter({ max: 2, waitMs: 30 * 1000 });

// Compared when the email does not exist, so both cases take the same time
const FAKE_HASH = hashPassword(randomBytes(16).toString("hex"));

const isText = (value) => typeof value === "string" && value.trim() !== "";

// What the browser is allowed to see about a user
const publicUser = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  sellerVerified: user.sellerVerified,
  isBanned: user.isBanned,
});

// A random code. It does not use the name, because this field is not encrypted.
const generateReferralCode = async () => {
  let code;
  let exists = true;

  while (exists) {
    code = "FDM" + randomBytes(4).toString("hex").toUpperCase();
    exists = await User.findOne({ referralCode: code });
  }

  return code;
};

const register = async (req, res, next) => {
  try {
    const { name, email, phone, password, role } = req.body;

    if (!["customer", "seller"].includes(role)) {
      return res.status(400).json({ message: "Invalid account type" });
    }

    if (!isText(name) || !isText(email) || !isText(password)) {
      return res.status(400).json({ message: "Name, email and password are required" });
    }

    if (!isEmail(email)) {
      return res.status(400).json({ message: "Email is not valid" });
    }

    if (!isPhone(phone)) {
      return res.status(400).json({ message: "Phone number is not valid" });
    }

    if (password.length < 8) {
      return res.status(400).json({ message: "Password must be at least 8 characters" });
    }

    const existingUser = await User.findByEmail(email);
    if (existingUser) {
      return res.status(400).json({ message: "User already exists" });
    }

    const referralCode = await generateReferralCode();

    // name, email and phone are encrypted by the User model before saving
    const user = await User.create({
      name,
      email,
      phone,
      password,
      role,
      sellerVerified: role === "seller" ? false : true,
      isBanned: false,
      referralCode,
    });

    res.status(201).json({
      message: "User registered successfully",
      user: publicUser(user),
    });
  } catch (error) {
    next(error);
  }
};

// Why this account may not log in, or null when it may
const findAccountProblem = (user) => {
  if (!user.isAccountGenuine()) {
    console.error("⚠️ Account data was changed outside the app:", user._id.toString());
    return "Account check failed. Please contact the admin.";
  }
  if (user.isBanned) return "Your account has been banned";
  return null;
};

// First login: make the secret for the user's phone. It is encrypted by the User model.
const makePhoneSecret = async (user) => {
  const secret = createSecret();
  user.twoStepSecret = secret;
  user.lastCodeStep = undefined; // the codes of an older phone do not count any more
  await user.save();
  return secret;
};

// The token goes only into a protected cookie, never into the answer
const finishLogin = async (req, res, user) => {
  await startSession(req, res, user);
  res.status(200).json({ message: "Login successful", user: publicUser(user) });
};

// Step 1: email and password
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!isText(email) || !isText(password)) {
      return res.status(400).json({ message: "Email and password are required" });
    }

    const tryId = `${email.trim().toLowerCase()}|${req.ip}`;
    if (!passwordTries.take(tryId)) {
      return res.status(429).json({ message: "Too many wrong tries. Please wait 15 minutes" });
    }

    const user = await User.findByEmail(email);
    const isRight = checkPassword(password, user ? user.password : FAKE_HASH);

    // the same message for both cases, so nobody can test which emails exist
    if (!user || !isRight) {
      return res.status(401).json({ message: "Wrong email or password" });
    }
    passwordTries.clear(tryId);

    const problem = findAccountProblem(user);
    if (problem) return res.status(403).json({ message: problem });

    // The password alone never opens the account. Everyone also needs a code.
    // Until the phone is set up, the answer also has the setup key.
    const setupKey = user.twoStepEnabled ? null : await makePhoneSecret(user);

    res.status(200).json({
      message: "Enter the code from your authenticator app",
      ticket: createLoginTicket(user),
      setupKey,
    });
  } catch (error) {
    next(error);
  }
};

// Step 2: the 6-digit code. The ticket shows that step 1 was correct.
const loginWithCode = async (req, res, next) => {
  try {
    const { ticket, code } = req.body;

    const userId = readLoginTicket(ticket);
    const user = userId && (await User.findById(userId));
    if (!user || !user.twoStepSecret) {
      return res.status(400).json({ message: "Please log in again", startAgain: true });
    }

    const accountProblem = findAccountProblem(user);
    if (accountProblem) return res.status(403).json({ message: accountProblem });

    const codeProblem = await checkCode(user, code);
    if (codeProblem) return res.status(400).json({ message: codeProblem });

    // the first correct code shows that the phone is set up
    if (!user.twoStepEnabled) {
      user.twoStepEnabled = true;
      await user.save();
    }

    await finishLogin(req, res, user);
  } catch (error) {
    next(error);
  }
};

const logout = async (req, res, next) => {
  try {
    await endSession(req, res);
    res.status(200).json({ message: "Logged out" });
  } catch (error) {
    next(error);
  }
};

const logoutEverywhere = async (req, res, next) => {
  try {
    await endAllSessions(req.user._id);
    await endSession(req, res);
    res.status(200).json({ message: "Logged out on all devices" });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  logout,
  logoutEverywhere,
  register,
  login,
  loginWithCode,
  generateReferralCode,
};
