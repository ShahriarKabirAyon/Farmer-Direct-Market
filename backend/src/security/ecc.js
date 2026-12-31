// ECC encryption (EC-ElGamal) written from scratch.
// crypto.randomBytes is used only to get random numbers. All ECC maths is our own.
const { randomBytes } = require("crypto");
 
// ---------- 1. The curve: y^2 = x^3 + 7 (mod P). Its public name is secp256k1 ----------
 
const P = 0xfffffffffffffffffffffffffffffffffffffffffffffffffffffffefffffc2fn; // a big prime
const N = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n; // how many points
const G = {
  // the starting point, the same for everyone
  x: 0x79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798n,
  y: 0x483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8n,
};
 
const NUMBER_BYTES = 32; // 256 bits
const POINT_BYTES = NUMBER_BYTES * 2; // x and y
const TEXT_BYTES = 30; // how much text fits into one point
 
// ---------- 2. Small helpers ----------
 
const mod = (number) => ((number % P) + P) % P; // keeps every number between 0 and P
 
const bytesToNumber = (bytes) => BigInt("0x" + bytes.toString("hex"));
 
const numberToBytes = (number) =>
  Buffer.from(number.toString(16).padStart(NUMBER_BYTES * 2, "0"), "hex");
 
const modPow = (base, power) => {
  let result = 1n;
  base = mod(base);
  while (power > 0n) {
    if (power % 2n === 1n) result = (result * base) % P;
    base = (base * base) % P;
    power = power / 2n;
  }
  return result;
};
 
// 1 / number (mod P), with the Extended Euclid algorithm
const inverse = (number) => {
  let [oldR, r] = [mod(number), P];
  let [oldS, s] = [1n, 0n];
  while (r !== 0n) {
    const q = oldR / r;
    [oldR, r] = [r, oldR - q * r];
    [oldS, s] = [s, oldS - q * s];
  }
  return mod(oldS);
};
 
const isOnCurve = ({ x, y }) => x < P && y < P && mod(y * y - x * x * x - 7n) === 0n;
 
// ---------- 3. Point maths. null means "point at infinity", the zero of points ----------
 
const addPoints = (a, b) => {
  if (a === null) return b;
  if (b === null) return a;
  if (a.x === b.x && mod(a.y + b.y) === 0n) return null;
 
  // slope of the line through the two points (or the tangent if they are the same)
  const slope =
    a.x === b.x
      ? mod(3n * a.x * a.x * inverse(2n * a.y))
      : mod((b.y - a.y) * inverse(b.x - a.x));
 
  const x = mod(slope * slope - a.x - b.x);
  const y = mod(slope * (a.x - x) - a.y);
  return { x, y };
};
 
const negate = (point) => (point === null ? null : { x: point.x, y: mod(-point.y) });
 
// number * point = point + point + point ... (done quickly by doubling)
const multiplyPoint = (number, point) => {
  let result = null;
  let current = point;
  while (number > 0n) {
    if (number % 2n === 1n) result = addPoints(result, current);
    current = addPoints(current, current);
    number = number / 2n;
  }
  return result;
};
 
const randomNumber = () => {
  while (true) {
    const number = bytesToNumber(randomBytes(NUMBER_BYTES));
    if (number > 0n && number < N) return number;
  }
};
 
// ---------- 4. Making the key pair ----------
 
const generateKeyPair = () => {
  const d = randomNumber(); // private key: a secret number
  const Q = multiplyPoint(d, G); // public key: Q = d * G
 
  // saved as hex text, so the keys can be stored in the database later
  return {
    publicKey: { x: Q.x.toString(16), y: Q.y.toString(16) },
    privateKey: { d: d.toString(16) },
  };
};
 
// ---------- 5. Turning text into a point, and back ----------
// x = [length][up to 30 bytes of text][try number]
// Not every x is on the curve, so we change the try number until one is.
 
const textToPoint = (piece) => {
  const block = Buffer.alloc(NUMBER_BYTES);
  block[0] = piece.length;
  piece.copy(block, 1);
 
  for (let tryNumber = 0; tryNumber < 256; tryNumber++) {
    block[NUMBER_BYTES - 1] = tryNumber;
    const x = bytesToNumber(block);
    const y = modPow(x * x * x + 7n, (P + 1n) / 4n); // square root (mod P)
    if (isOnCurve({ x, y })) return { x, y };
  }
  throw new Error("Could not turn text into a point");
};
 
const pointToText = (point) => {
  if (point === null) throw new Error("ECC decryption failed");
  const block = numberToBytes(point.x);
  if (block[0] > TEXT_BYTES) throw new Error("ECC decryption failed");
  return block.subarray(1, 1 + block[0]);
};
 
const pointToBytes = (point) =>
  Buffer.concat([numberToBytes(point.x), numberToBytes(point.y)]);
 
const bytesToPoint = (bytes) => {
  const point = {
    x: bytesToNumber(bytes.subarray(0, NUMBER_BYTES)),
    y: bytesToNumber(bytes.subarray(NUMBER_BYTES)),
  };
  if (!isOnCurve(point)) throw new Error("ECC decryption failed");
  return point;
};
 
// ---------- 6. Encrypt and decrypt text ----------
 
const encrypt = (text, publicKey) => {
  const Q = { x: BigInt("0x" + publicKey.x), y: BigInt("0x" + publicKey.y) };
  if (!isOnCurve(Q)) throw new Error("Wrong ECC public key");
 
  const bytes = Buffer.from(text, "utf8");
  const output = [];
 
  // long text is cut into pieces, and each piece gets its own random k
  let start = 0;
  do {
    const M = textToPoint(bytes.subarray(start, start + TEXT_BYTES));
    const k = randomNumber();
    const C1 = multiplyPoint(k, G); // C1 = k * G
    const C2 = addPoints(M, multiplyPoint(k, Q)); // C2 = M + k * Q
    output.push(pointToBytes(C1), pointToBytes(C2));
    start += TEXT_BYTES;
  } while (start < bytes.length);
 
  return Buffer.concat(output).toString("base64");
};
 
const decrypt = (cipherText, privateKey) => {
  const d = BigInt("0x" + privateKey.d);
  const bytes = Buffer.from(cipherText, "base64");
  const pieces = [];
 
  if (bytes.length === 0 || bytes.length % (POINT_BYTES * 2) !== 0) {
    throw new Error("ECC decryption failed");
  }
 
  for (let start = 0; start < bytes.length; start += POINT_BYTES * 2) {
    const C1 = bytesToPoint(bytes.subarray(start, start + POINT_BYTES));
    const C2 = bytesToPoint(bytes.subarray(start + POINT_BYTES, start + POINT_BYTES * 2));
    const M = addPoints(C2, negate(multiplyPoint(d, C1))); // M = C2 - d * C1
    pieces.push(pointToText(M));
  }
 
  return Buffer.concat(pieces).toString("utf8");
};
 
module.exports = { generateKeyPair, encrypt, decrypt };
 