// The second step of login: checks a code from the authenticator app.
const User = require("../models/User");
const createLimiter = require("./attempts");
const { findCodeStep } = require("./totp");

// Stops someone from trying all one million codes
const codeTries = createLimiter({ max: 5, waitMs: 5 * 60 * 1000 });

// Returns an error message, or null when the code is right
const checkCode = async (user, code) => {
  const id = user._id.toString();
  if (!codeTries.take(id)) return "Too many wrong codes. Please wait 5 minutes";

  const step =
    typeof code === "string" && /^\d{6}$/.test(code.trim())
      ? findCodeStep(user.twoStepSecret, code.trim())
      : null;

  // each code works only once, even if someone saw it on the screen
  if (step !== null) {
    const used = await User.updateOne(
      { _id: user._id, lastCodeStep: { $not: { $gte: step } } },
      { $set: { lastCodeStep: step } }
    );
    if (used.modifiedCount === 1) {
      codeTries.clear(id);
      return null;
    }
  }

  return "Wrong code. Please use the newest code from your app";
};

module.exports = { checkCode };
