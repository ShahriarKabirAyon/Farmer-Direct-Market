const { checkPassword } = require("../security/passwordHash");
const { checkCode } = require("../security/twoStep");
const { endSession, endAllSessions } = require("../security/sessions");

// For a new phone. Two-step login cannot be turned off: the user is logged out,
// and the next login asks to set up the new phone.
const changePhone = async (req, res, next) => {
  try {
    const user = req.user;
    const { password, code } = req.body;

    if (!checkPassword(password, user.password)) {
      return res.status(400).json({ message: "Password is wrong" });
    }

    const problem = await checkCode(user, code);
    if (problem) return res.status(400).json({ message: problem });

    user.twoStepEnabled = false;
    user.twoStepSecret = "";
    await user.save();

    await endAllSessions(user._id);
    await endSession(req, res);
    res.status(200).json({ message: "Log in again to set up your new phone" });
  } catch (error) {
    next(error);
  }
};

module.exports = { changePhone };
