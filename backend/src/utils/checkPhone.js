// 6 to 15 digits, with an optional + in front
const isPhone = (value) => typeof value === "string" && /^\+?[0-9]{6,15}$/.test(value.trim());

module.exports = isPhone;
