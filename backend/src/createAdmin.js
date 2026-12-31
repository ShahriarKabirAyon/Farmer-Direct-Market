// Makes the first admin account. Nobody can register as an admin on the website.
// Run: node src/createAdmin.js admin@gmail.com YourPassword
const { mongodburl } = require("./secret");
const mongoose = require("mongoose");
const User = require("./models/User");
const { initKeys } = require("./security/keyManager");
const { generateReferralCode } = require("./controllers/authcontroller");

const createAdmin = async () => {
  const [email, password] = process.argv.slice(2);
  if (!email || !email.includes("@") || !password || password.length < 8) {
    throw new Error(
      "Write an email and a password (at least 8 characters):\n" +
        "node src/createAdmin.js admin@gmail.com YourPassword"
    );
  }

  await mongoose.connect(mongodburl);
  await initKeys();

  if (await User.findByEmail(email)) {
    console.log("This account already exists. Nothing was changed.");
    return;
  }

  await User.create({
    name: "Admin",
    email,
    password,
    role: "admin",
    sellerVerified: true,
    referralCode: await generateReferralCode(),
  });
  console.log("Admin created:", email);
};

createAdmin()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("Stopped:", error.message);
    process.exit(1);
  });
