// Final check: is everything in the database encrypted, unchanged and readable for the app?
// It only reads. It never prints the private text.
// Run: node src/security/checkDatabase.js
const { mongodburl } = require("../secret");
const mongoose = require("mongoose");
const { initKeys } = require("./keyManager");
const { checkEverything } = require("./savedData");

const run = async () => {
  await mongoose.connect(mongodburl);
  await initKeys();

  let problemCount = 0;
  for (const { collection, rows, encrypted, problems } of await checkEverything()) {
    const word = problems.length === 0 ? "PASS" : "FAIL";
    console.log(`${word} - ${collection}: ${rows} rows, ${encrypted} encrypted values opened`);
    problems.forEach((problem) => console.log("       ", problem));
    problemCount += problems.length;
  }

  console.log(problemCount === 0 ? "ALL GOOD" : `Problems found: ${problemCount}`);
};

run()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("Stopped:", error.message);
    process.exit(1);
  });
