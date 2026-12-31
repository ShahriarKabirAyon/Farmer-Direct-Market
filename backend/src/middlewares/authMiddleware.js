const User = require("../models/User");
const { findSession } = require("../security/sessions");

const isLoggedIn = async (req, res, next) => {
  try {
    const session = await findSession(req);
    if (!session) {
      return res.status(401).json({ message: "Please log in." });
    }

    const user = await User.findById(session.user);

    // stops someone who changed a role or password directly in the database
    if (!user || !user.isAccountGenuine()) {
      return res.status(401).json({ message: "Account check failed. Please log in again." });
    }

    // two-step login is required for every user, also for old sessions
    if (!user.twoStepEnabled) {
      return res.status(401).json({ message: "Please log in and set up two-step login." });
    }

    if (user.isBanned) {
      return res.status(401).json({ message: "Your account has been banned." });
    }

    req.user = user;
    req.session = session;
    next();
  } catch (error) {
    next(error);
  }
};

const authorizeRoles = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: "Access denied" });
    }
    next();
  };
};

module.exports = { isLoggedIn, authorizeRoles };
