// Checks text from a request. Returns an error message, or null when it is fine.
// ECC is slow, so every encrypted text has a length limit.
const checkText = (value, label, limit) => {
  if (typeof value !== "string" || !value.trim()) return `${label} is required`;
  if (value.trim().length > limit) return `${label} can have at most ${limit} characters`;
  return null;
};

module.exports = checkText;
