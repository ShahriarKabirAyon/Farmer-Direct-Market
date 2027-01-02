// Adds the new seals to orders, gift cards and wallets that were saved before these seals existed.
// Run it once after updating the project, with the server stopped:
// node src/security/sealOldData.js
const { mongodburl } = require("../secret");
const mongoose = require("mongoose");
const { initKeys } = require("./keyManager");
const { sealOldRows } = require("./savedData");

const run = async () => {
  await mongoose.connect(mongodburl);
  await initKeys();
  const { sealed, alreadySealed } = await sealOldRows();
  console.log(`Done. Sealed now: ${sealed}. Already sealed: ${alreadySealed}.`);
};

run()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("Stopped:", error.message);
    process.exit(1);
  });
