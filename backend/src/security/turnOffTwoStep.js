// Use this only when someone lost their phone and cannot log in.
// Run: node src/security/turnOffTwoStep.js user@example.com
const { mongodburl } = require("../secret");
const mongoose = require("mongoose");
const User = require("../models/User");
const { initKeys } = require("./keyManager");

const run = async () => {
  const email = process.argv[2];
  if (!email) throw new Error("Write the email after the command");

  await mongoose.connect(mongodburl);
  await initKeys();

  const user = await User.findByEmail(email);
  if (!user) throw new Error("No account with this email");
  if (!user.isAccountGenuine()) throw new Error("This account was changed outside the app");

  user.twoStepEnabled = false;
  user.twoStepSecret = "";
  await user.save();
  console.log("Phone removed. The next login sets up a new phone for", email);
};

run()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("Stopped:", error.message);
    process.exit(1);
  });
