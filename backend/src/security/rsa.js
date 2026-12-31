// RSA encryption written from scratch.
// crypto.randomBytes is used only to get random numbers. All RSA maths is our own.
const { randomBytes } = require("crypto");
 
const KEY_BYTES = 256; // 256 bytes = 2048 bits
const MAX_MESSAGE_BYTES = KEY_BYTES - 11; // 11 bytes are kept for padding
const E = 65537n; // the usual public number for RSA
 
// ---------- 1. Small helpers: bytes <-> big number ----------
 
const bytesToNumber = (bytes) => BigInt("0x" + bytes.toString("hex"));
 
const numberToBytes = (number, length) =>
  Buffer.from(number.toString(16).padStart(length * 2, "0"), "hex");
 
// ---------- 2. Maths ----------
 
// (base ^ power) mod n, done in small steps so the numbers never get too big
const modPow = (base, power, n) => {
  let result = 1n;
  base = base % n;
 
  while (power > 0n) {
    if (power % 2n === 1n) {
      result = (result * base) % n;
    }
    base = (base * base) % n;
    power = power / 2n;
  }
 
  return result;
};
 
// Finds d where (e * d) mod phi = 1 (Extended Euclid algorithm)
const modInverse = (e, phi) => {
  let [oldR, r] = [e, phi];
  let [oldS, s] = [1n, 0n];
 
  while (r !== 0n) {
    const q = oldR / r;
    [oldR, r] = [r, oldR - q * r];
    [oldS, s] = [s, oldS - q * s];
  }
 
  if (oldR !== 1n) {
    throw new Error("No inverse exists");
  }
 
  return ((oldS % phi) + phi) % phi;
};
 
// ---------- 3. Finding big prime numbers ----------
 
const SMALL_PRIMES = [3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n, 41n, 43n, 47n];
 
// Miller-Rabin test: checks if a big number is prime
const isPrime = (n, rounds = 40) => {
  for (const p of SMALL_PRIMES) {
    if (n % p === 0n) return n === p;
  }
 
  // write n - 1 as (2^s) * d, where d is odd
  let d = n - 1n;
  let s = 0;
  while (d % 2n === 0n) {
    d = d / 2n;
    s++;
  }
 
  const size = n.toString(16).length / 2 + 1;
 
  for (let i = 0; i < rounds; i++) {
    const a = 2n + (bytesToNumber(randomBytes(size)) % (n - 3n));
    let x = modPow(a, d, n);
 
    if (x === 1n || x === n - 1n) continue;
 
    let passed = false;
    for (let j = 1; j < s; j++) {
      x = (x * x) % n;
      if (x === n - 1n) {
        passed = true;
        break;
      }
    }
 
    if (!passed) return false; // surely not prime
  }
 
  return true;
};
 
const generatePrime = (byteLength) => {
  while (true) {
    const bytes = randomBytes(byteLength);
    bytes[0] |= 0b11000000; // make sure the number is big enough
    bytes[byteLength - 1] |= 1; // make sure the number is odd
 
    const number = bytesToNumber(bytes);
    if (number % E !== 1n && isPrime(number)) {
      return number;
    }
  }
};
 
// ---------- 4. Making the key pair ----------
 
const generateKeyPair = () => {
  const p = generatePrime(KEY_BYTES / 2);
  let q = generatePrime(KEY_BYTES / 2);
  while (q === p) {
    q = generatePrime(KEY_BYTES / 2);
  }
 
  const n = p * q;
  const phi = (p - 1n) * (q - 1n);
  const d = modInverse(E, phi);
 
  // saved as hex text, so the keys can be stored in the database later
  return {
    publicKey: { n: n.toString(16), e: E.toString(16) },
    privateKey: { n: n.toString(16), d: d.toString(16) },
  };
};
 
// ---------- 5. Padding: adds random bytes, so the same text never looks the same ----------
// Block = 00 02 [random bytes, never 0] 00 [message]
 
const addPadding = (message) => {
  const padding = randomBytes(KEY_BYTES - message.length - 3);
  for (let i = 0; i < padding.length; i++) {
    while (padding[i] === 0) {
      padding[i] = randomBytes(1)[0];
    }
  }
 
  return Buffer.concat([Buffer.from([0, 2]), padding, Buffer.from([0]), message]);
};
 
const removePadding = (block) => {
  const end = block.indexOf(0, 2);
 
  if (block[0] !== 0 || block[1] !== 2 || end < 10) {
    throw new Error("RSA decryption failed");
  }
 
  return block.subarray(end + 1);
};
 
// ---------- 6. Encrypt and decrypt text ----------
 
const encrypt = (text, publicKey) => {
  const n = BigInt("0x" + publicKey.n);
  const e = BigInt("0x" + publicKey.e);
  const bytes = Buffer.from(text, "utf8");
  const blocks = [];
 
  // long text is cut into pieces, and each piece is encrypted
  let start = 0;
  do {
    const piece = bytes.subarray(start, start + MAX_MESSAGE_BYTES);
    const message = bytesToNumber(addPadding(piece));
    const cipher = modPow(message, e, n); // cipher = message^e mod n
    blocks.push(numberToBytes(cipher, KEY_BYTES));
    start += MAX_MESSAGE_BYTES;
  } while (start < bytes.length);
 
  return Buffer.concat(blocks).toString("base64");
};
 
const decrypt = (cipherText, privateKey) => {
  const n = BigInt("0x" + privateKey.n);
  const d = BigInt("0x" + privateKey.d);
  const bytes = Buffer.from(cipherText, "base64");
  const pieces = [];
 
  if (bytes.length === 0 || bytes.length % KEY_BYTES !== 0) {
    throw new Error("RSA decryption failed");
  }
 
  for (let start = 0; start < bytes.length; start += KEY_BYTES) {
    const cipher = bytesToNumber(bytes.subarray(start, start + KEY_BYTES));
    const message = modPow(cipher, d, n); // message = cipher^d mod n
    pieces.push(removePadding(numberToBytes(message, KEY_BYTES)));
  }
 
  return Buffer.concat(pieces).toString("utf8");
};
 
module.exports = { generateKeyPair, encrypt, decrypt };
 