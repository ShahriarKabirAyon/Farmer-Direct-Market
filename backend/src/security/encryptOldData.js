// Encrypts old orders, chats, reviews and gift cards. Run it once, with the server stopped.
// Safe to run again: values that are already encrypted are skipped.
// Run: node src/security/encryptOldData.js
const fs = require("fs");
const os = require("os");
const path = require("path");
const { mongodburl } = require("../secret");
const mongoose = require("mongoose");
const { initKeys } = require("./keyManager");
const { encryptPlainData } = require("./savedData");

// Copies the rows to your home folder first, one file per collection.
// Compass can import these files. They are readable, so delete them when all is fine.
const makeBackup = async () => {
  const folder = path.join(os.homedir(), `farmer-backup-${Date.now()}`);
  fs.mkdirSync(folder);

  for (const name of ["orders", "chats", "reviews", "giftcards"]) {
    const rows = await mongoose.connection.collection(name).find().toArray();
    const text = mongoose.mongo.BSON.EJSON.stringify(rows, null, 2);
    fs.writeFileSync(path.join(folder, `${name}.json`), text);
  }
  console.log("Backup saved in:", folder);
};

const run = async () => {
  await mongoose.connect(mongodburl);
  await initKeys();
  await makeBackup();
  const { encrypted, alreadyEncrypted } = await encryptPlainData();
  console.log(`Done. Encrypted now: ${encrypted}. Already encrypted: ${alreadyEncrypted}.`);
};

run()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("Stopped:", error.message);
    process.exit(1);
  });
