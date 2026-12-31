// Encrypts the accounts that were made before encryption was added.
// Safe to run more than once: accounts that are already encrypted are skipped.
// Run: node src/security/encryptOldUsers.js
const { mongodburl } = require("../secret");
const mongoose = require("mongoose");
const User = require("../models/User");
const { initKeys } = require("./keyManager");
const { isProtected, protect, unprotect, makeSeal, makeEmailLookup } = require("./dataProtection");
const { generateReferralCode } = require("../controllers/authcontroller");

const encryptOldUsers = async () => {
  await mongoose.connect(mongodburl);
  await initKeys();
  await User.init();

  // read the raw rows, exactly as they are in the database
  const rows = await User.collection.find().toArray();
  let changed = 0;

  for (const row of rows) {
    if (isProtected(row.email)) continue;

    const email = row.email.trim().toLowerCase();
    const update = {
      name: protect(row.name, "user", `User:${row._id}:name`),
      email: protect(email, "user", `User:${row._id}:email`),
      emailLookup: makeEmailLookup(email),
      accountSeal: makeSeal(User.accountText(row)),
      referralCode: await generateReferralCode(),
    };

    // open it again before saving, to be sure nothing is lost
    if (
      unprotect(update.name, `User:${row._id}:name`) !== row.name ||
      unprotect(update.email, `User:${row._id}:email`) !== email
    ) {
      throw new Error("Test decryption failed. This account was not changed.");
    }

    await User.collection.updateOne({ _id: row._id }, { $set: update });
    changed++;
  }

  console.log(`Done. Encrypted now: ${changed}. Already encrypted: ${rows.length - changed}.`);
};

encryptOldUsers()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("Stopped:", error.message);
    process.exit(1);
  });
