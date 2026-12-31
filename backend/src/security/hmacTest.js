// Checks that our SHA-256 and HMAC work. Run: node src/security/hmacTest.js
const { randomBytes } = require("crypto");
const { sha256, createHmac, verifyHmac } = require("./hmac");
 
const check = (name, passed) => {
  console.log(passed ? "PASS" : "FAIL", "-", name);
  if (!passed) process.exitCode = 1;
};
 
// The official SHA-256 answer for "abc"
const official = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
check("SHA-256 matches the official answer", sha256("abc").toString("hex") === official);
 
const key = randomBytes(32).toString("hex");
const message = "Send 50 taka to Seller";
const seal = createHmac(message, key);
 
console.log("\nMessage :", message);
console.log("Seal    :", seal);
console.log("Changed :", "Send 90 taka to Seller");
console.log("New seal:", createHmac("Send 90 taka to Seller", key), "\n");
 
check("unchanged data is accepted", verifyHmac(message, key, seal));
check("changed data is caught", !verifyHmac("Send 90 taka to Seller", key, seal));
check("a different key is caught", !verifyHmac(message, randomBytes(32).toString("hex"), seal));
check("Bangla text works", verifyHmac("আলু ৫০ টাকা", key, createHmac("আলু ৫০ টাকা", key)));
 