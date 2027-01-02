// A simple email check: something@something.something
const isEmail = (value) =>
  typeof value === "string" && value.trim().length <= 120 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

module.exports = isEmail;
