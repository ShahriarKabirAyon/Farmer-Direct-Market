const { frontendUrl } = require("../secret");

// Stops other websites from sending requests in the name of a logged-in user (CSRF).
// The browser always writes the real website address in the Origin header.
const checkOrigin = (req, res, next) => {
  const origin = req.headers.origin;
  const onlyReads = ["GET", "HEAD", "OPTIONS"].includes(req.method);

  if (!onlyReads && origin && origin !== frontendUrl) {
    return res.status(403).json({ message: "Request from another website was blocked" });
  }
  next();
};

module.exports = checkOrigin;
