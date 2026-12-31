// The 6-digit codes of an authenticator app (TOTP), written from scratch.
// The phone and the server know the same secret. Both mix it with the current time,
// so both get the same code, and the code changes every 30 seconds.
const { randomBytes } = require("crypto");

const STEP_SECONDS = 30;
const SECRET_BYTES = 20;
const BLOCK_BYTES = 64;

// ---------- 1. SHA-1. Authenticator apps expect it, and it is used only for these codes ----------

const rotateLeft = (x, count) => (x << count) | (x >>> (32 - count));

const sha1 = (input) => {
  // padding: add 0x80, then zeros, then the length in bits
  const total = Math.ceil((input.length + 9) / BLOCK_BYTES) * BLOCK_BYTES;
  const padded = Buffer.alloc(total);
  input.copy(padded);
  padded[input.length] = 0x80;
  padded.writeBigUInt64BE(BigInt(input.length) * 8n, total - 8);

  const h = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0];

  for (let start = 0; start < total; start += BLOCK_BYTES) {
    const w = [];
    for (let i = 0; i < 16; i++) w[i] = padded.readInt32BE(start + i * 4);
    for (let i = 16; i < 80; i++) {
      w[i] = rotateLeft(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1);
    }

    let [a, b, c, d, e] = h;
    for (let i = 0; i < 80; i++) {
      let mixed, k;
      if (i < 20) [mixed, k] = [(b & c) | (~b & d), 0x5a827999];
      else if (i < 40) [mixed, k] = [b ^ c ^ d, 0x6ed9eba1];
      else if (i < 60) [mixed, k] = [(b & c) | (b & d) | (c & d), 0x8f1bbcdc];
      else [mixed, k] = [b ^ c ^ d, 0xca62c1d6];

      const next = (rotateLeft(a, 5) + mixed + e + k + w[i]) | 0;
      [e, d, c, b, a] = [d, c, rotateLeft(b, 30), a, next];
    }

    [a, b, c, d, e].forEach((value, i) => {
      h[i] = (h[i] + value) | 0;
    });
  }

  const output = Buffer.alloc(20);
  h.forEach((value, i) => output.writeInt32BE(value, i * 4));
  return output;
};

const hmacSha1 = (key, message) => {
  const inner = Buffer.alloc(BLOCK_BYTES, 0x36);
  const outer = Buffer.alloc(BLOCK_BYTES, 0x5c);
  key.forEach((byte, i) => {
    inner[i] ^= byte;
    outer[i] ^= byte;
  });
  return sha1(Buffer.concat([outer, sha1(Buffer.concat([inner, message]))]));
};

// ---------- 2. Base32: the secret as letters, so a person can type it into the phone ----------

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

const toBase32 = (bytes) => {
  const bits = [...bytes].map((byte) => byte.toString(2).padStart(8, "0")).join("");
  return bits.match(/.{5}/g).map((five) => LETTERS[parseInt(five, 2)]).join("");
};

const fromBase32 = (text) => {
  const bits = [...text].map((letter) => LETTERS.indexOf(letter).toString(2).padStart(5, "0")).join("");
  return Buffer.from(bits.match(/.{8}/g).map((eight) => parseInt(eight, 2)));
};

// ---------- 3. The codes ----------

const createSecret = () => toBase32(randomBytes(SECRET_BYTES)); // 32 letters

const currentStep = () => Math.floor(Date.now() / 1000 / STEP_SECONDS);

const codeForStep = (secret, step) => {
  const time = Buffer.alloc(8);
  time.writeBigUInt64BE(BigInt(step));
  const hash = hmacSha1(fromBase32(secret), time);

  // the last 4 bits say which 4 bytes to use (rule from the standard)
  const start = hash[19] & 15;
  const number = hash.readUInt32BE(start) & 0x7fffffff;
  return String(number % 1000000).padStart(6, "0");
};

// Returns the time step the code belongs to, or null when the code is wrong.
// One step before and after is accepted, because phone clocks are not exact.
const findCodeStep = (secret, code) => {
  const now = currentStep();
  for (const step of [now, now - 1, now + 1]) {
    if (codeForStep(secret, step) === code) return step;
  }
  return null;
};

module.exports = { createSecret, codeForStep, currentStep, findCodeStep };
