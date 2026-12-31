// Secure sessions: makes, checks and ends logins.
const { randomBytes } = require("crypto");
const Session = require("../models/Session");
const { sha256 } = require("./hmac");
const { makeSeal, checkSeal } = require("./dataProtection");

const COOKIE_NAME = "sid";
const MAX_AGE_MS = 8 * 60 * 60 * 1000; // log in again after 8 hours
const MAX_IDLE_MS = 30 * 60 * 1000; // or after 30 minutes without using the app
const SAVE_EVERY_MS = 60 * 1000;

const cookieOptions = {
  httpOnly: true, // JavaScript cannot read it, so a script attack cannot steal it
  secure: true, // sent only over HTTPS (browsers also allow it on localhost)
  sameSite: "strict", // not sent when another website makes the request
  path: "/api",
};

const hash = (text) => sha256(text).toString("hex");

const browserHashOf = (req) => hash("browser:" + (req.headers["user-agent"] || ""));

const sealText = (session) =>
  [
    "session",
    session.tokenHash,
    session.user,
    session.browserHash,
    session.expiresAt.getTime(),
  ].join("|");

const readToken = (req) => {
  const cookies = (req.headers.cookie || "").split(";").map((part) => part.trim());
  const found = cookies.find((part) => part.startsWith(COOKIE_NAME + "="));
  return found ? found.slice(COOKIE_NAME.length + 1) : null;
};

const deleteSession = async (req) => {
  const token = readToken(req);
  if (token) await Session.deleteOne({ tokenHash: hash(token) });
};

// Every login gets a completely new random token
const startSession = async (req, res, user) => {
  await deleteSession(req);

  const token = randomBytes(32).toString("hex");
  const session = {
    tokenHash: hash(token),
    user: user._id,
    browserHash: browserHashOf(req),
    lastUsedAt: new Date(),
    expiresAt: new Date(Date.now() + MAX_AGE_MS),
  };
  session.seal = makeSeal(sealText(session));

  await Session.create(session);
  res.cookie(COOKIE_NAME, token, { ...cookieOptions, maxAge: MAX_AGE_MS });
};

// Returns the session of this request, or null when there is no good one
const findSession = async (req) => {
  const token = readToken(req);
  if (!token) return null;

  const session = await Session.findOne({ tokenHash: hash(token) });
  if (!session) return null;

  const now = Date.now();
  const isGood =
    checkSeal(sealText(session), session.seal) &&
    session.expiresAt.getTime() > now &&
    now - session.lastUsedAt.getTime() < MAX_IDLE_MS &&
    session.browserHash === browserHashOf(req); // a stolen cookie fails in another browser

  if (!isGood) {
    await session.deleteOne();
    return null;
  }

  if (now - session.lastUsedAt.getTime() > SAVE_EVERY_MS) {
    await Session.updateOne({ _id: session._id }, { $set: { lastUsedAt: new Date(now) } });
  }
  return session;
};

// Logout: the row is deleted, so the token is useless even if someone copied it
const endSession = async (req, res) => {
  await deleteSession(req);
  res.clearCookie(COOKIE_NAME, cookieOptions);
};

// Logs the user out everywhere, except in the session given as "keep"
const endAllSessions = async (userId, keep = null) => {
  await Session.deleteMany({ user: userId, ...(keep && { _id: { $ne: keep._id } }) });
};

module.exports = { startSession, findSession, endSession, endAllSessions };
