// Password hashing written from scratch: PBKDF2 with our own HMAC-SHA256.
// A password is never encrypted, because nobody should be able to get it back.
// Saved text looks like: pbkdf2:<rounds>:<salt>:<hash>
const { randomBytes } = require("crypto"); // only for random numbers
const { sha256, sameText } = require("./hmac");

const ROUNDS = 20000; // makes every guess slow for an attacker
const SALT_BYTES = 16;
const BLOCK_BYTES = 64; // block size of SHA-256

// HMAC with one key, prepared once because it is used many thousand times
const prepareHmac = (keyBytes) => {
  const key = keyBytes.length > BLOCK_BYTES ? sha256(keyBytes) : keyBytes;
  const inner = Buffer.alloc(BLOCK_BYTES, 0x36);
  const outer = Buffer.alloc(BLOCK_BYTES, 0x5c);
  for (let i = 0; i < key.length; i++) {
    inner[i] ^= key[i];
    outer[i] ^= key[i];
  }
  return (message) => sha256(Buffer.concat([outer, sha256(Buffer.concat([inner, message]))]));
};

// PBKDF2: hash the password with the salt, then hash the result again and again.
// All results are mixed together with XOR.
const pbkdf2 = (password, salt, rounds) => {
  const hmac = prepareHmac(Buffer.from(password, "utf8"));

  let last = hmac(Buffer.concat([salt, Buffer.from([0, 0, 0, 1])])); // 1 = first output block
  const result = Buffer.from(last);
  for (let round = 1; round < rounds; round++) {
    last = hmac(last);
    for (let i = 0; i < result.length; i++) result[i] ^= last[i];
  }
  return result;
};

const hashPassword = (password) => {
  const salt = randomBytes(SALT_BYTES); // different for every user
  const hash = pbkdf2(password, salt, ROUNDS);
  return ["pbkdf2", ROUNDS, salt.toString("hex"), hash.toString("hex")].join(":");
};

// Hashes the typed password with the saved salt, and compares the two results
const checkPassword = (password, saved) => {
  const [name, rounds, salt, hash] = String(saved).split(":");
  if (typeof password !== "string" || name !== "pbkdf2" || !hash) return false;

  const typed = pbkdf2(password, Buffer.from(salt, "hex"), Number(rounds));
  return sameText(typed.toString("hex"), hash);
};

module.exports = { pbkdf2, hashPassword, checkPassword };
