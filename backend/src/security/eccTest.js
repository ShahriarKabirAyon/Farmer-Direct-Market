// Checks that our ECC works. Run: node src/security/eccTest.js
const { generateKeyPair, encrypt, decrypt } = require("./ecc");
 
const check = (name, passed) => {
  console.log(passed ? "PASS" : "FAIL", "-", name);
  if (!passed) process.exitCode = 1;
};
 
console.log("Making an ECC key pair...");
const { publicKey, privateKey } = generateKeyPair();
console.log("Private key size:", privateKey.d.length * 4, "bits (about)");
 
const email = "customer@gmail.com";
const encrypted = encrypt(email, publicKey);
console.log("\nOriginal :", email);
console.log("Encrypted:", encrypted.slice(0, 60) + "...");
console.log("Decrypted:", decrypt(encrypted, privateKey), "\n");
 
check("email comes back the same", decrypt(encrypted, privateKey) === email);
 
const bangla = "আমার নাম কৃষক";
check("Bangla text works", decrypt(encrypt(bangla, publicKey), privateKey) === bangla);
 
const longText = "ধান, গম আর আলু। ".repeat(50);
check("long text works", decrypt(encrypt(longText, publicKey), privateKey) === longText);
 
check("same text looks different each time", encrypt(email, publicKey) !== encrypted);
 
let refused = false;
try {
  refused = decrypt(encrypted, generateKeyPair().privateKey) !== email;
} catch {
  refused = true;
}
check("a different private key cannot open it", refused);
 