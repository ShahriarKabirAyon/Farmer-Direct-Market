// Shows only that the password was right. It cannot open any page.
// It looks like: <user id>.<end time>.<HMAC seal>
const { makeSeal, checkSeal } = require("./dataProtection");

const TICKET_MS = 10 * 60 * 1000; // enough time to set up the phone

const sealText = (userId, endTime) => ["login-ticket", userId, endTime].join("|");

const createLoginTicket = (user) => {
  const endTime = Date.now() + TICKET_MS;
  return [user._id, endTime, makeSeal(sealText(user._id, endTime))].join(".");
};

// Returns the user id, or null when the ticket is wrong or too old
const readLoginTicket = (ticket) => {
  if (typeof ticket !== "string") return null;

  const [userId, endTime, seal] = ticket.split(".");
  if (!checkSeal(sealText(userId, endTime), seal)) return null;
  return Number(endTime) > Date.now() ? userId : null;
};

module.exports = { createLoginTicket, readLoginTicket };
