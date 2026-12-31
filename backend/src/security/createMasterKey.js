// Makes the master key and adds it to backend/.env. Run this only once:
// node src/security/createMasterKey.js
const fs = require("fs");
const path = require("path");
const { generateKeyPair } = require("./rsa");
 
const envPath = path.join(__dirname, "../../.env");
 
if (!fs.existsSync(envPath)) {
  console.log("backend/.env was not found. Nothing was changed.");
  process.exit(1);
}
 
const envText = fs.readFileSync(envPath, "utf8");
 
// Never replace an existing master key: old data could not be opened any more
if (/^\s*MASTER_KEY\s*=/m.test(envText)) {
  console.log("MASTER_KEY is already in .env. Nothing was changed.");
  process.exit(0);
}
 
console.log("Making the master key, please wait...");
const masterKey = Buffer.from(JSON.stringify(generateKeyPair())).toString("base64");
const newLine = envText === "" || envText.endsWith("\n") ? "" : "\n";
fs.appendFileSync(envPath, `${newLine}MASTER_KEY=${masterKey}\n`);
 
console.log("Done. MASTER_KEY was added to .env. Keep a private backup of that file.");
 