// Locks text before it is saved, and opens it again when it is read.
// Saved text looks like: enc:<purpose>:<key version>:<mac version>:<cipher>:<seal>
const rsa = require("./rsa");
const ecc = require("./ecc");
const { createHmac, verifyHmac } = require("./hmac");
const { getActiveKey, getKeyVersions, getKey } = require("./keyManager");

const algorithms = { RSA: rsa, ECC: ecc };

// Opened text is remembered for a while, because opening it is slow
const cache = new Map();
const CACHE_SIZE = 2000;

const remember = (id, text) => {
  if (cache.size >= CACHE_SIZE) cache.delete(cache.keys().next().value);
  cache.set(id, text);
};

const isProtected = (value) => typeof value === "string" && value.startsWith("enc:");

// "place" says where the text belongs, such as "User:<id>:email".
// It is part of the seal, so text cannot be moved to another user or field.
const sealText = (place, purpose, keyVersion, cipher) =>
  [place, purpose, keyVersion, cipher].join("|");

// purpose "user" uses RSA, purpose "content" uses ECC
const protect = (text, purpose, place) => {
  const key = getActiveKey(purpose);
  const mac = getActiveKey("mac");

  const cipher = algorithms[key.algorithm].encrypt(text, key.publicKey);
  const seal = createHmac(sealText(place, purpose, key.version, cipher), mac.privateKey);

  return ["enc", purpose, key.version, mac.version, cipher, seal].join(":");
};

const unprotect = (saved, place) => {
  const cacheId = place + "|" + saved;
  if (cache.has(cacheId)) return cache.get(cacheId);

  const [start, purpose, keyVersion, macVersion, cipher, seal] = String(saved).split(":");
  if (start !== "enc") throw new Error(`${place} is not encrypted`);

  // 1. check the seal first
  const mac = getKey("mac", Number(macVersion));
  if (!verifyHmac(sealText(place, purpose, keyVersion, cipher), mac.privateKey, seal)) {
    throw new Error(`${place} was changed outside the app`);
  }

  // 2. only then decrypt
  const key = getKey(purpose, Number(keyVersion));
  const text = algorithms[key.algorithm].decrypt(cipher, key.privateKey);

  remember(cacheId, text);
  return text;
};

// Same as unprotect, but shows a warning text instead of stopping the whole page
const readProtected = (saved, place) => {
  try {
    return unprotect(saved, place);
  } catch (error) {
    console.error("⚠️ Data check failed:", error.message);
    return "[data was changed]";
  }
};

// A seal for values that stay readable, such as the role
const makeSeal = (text) => {
  const mac = getActiveKey("mac");
  return `${mac.version}:${createHmac(text, mac.privateKey)}`;
};

const checkSeal = (text, saved) => {
  try {
    const [version, seal] = String(saved).split(":");
    return verifyHmac(text, getKey("mac", Number(version)).privateKey, seal);
  } catch {
    return false;
  }
};

// Every encryption of an email looks different, so we cannot search for it.
// This gives the same secret fingerprint for the same email every time.
// The list has one fingerprint per version of the lookup key, the newest first,
// so a row is found before, during and after a rotation of this key.
const listLookups = (text) =>
  getKeyVersions("lookup").map((key) => createHmac(text, key.privateKey));

const listEmailLookups = (email) => listLookups("email:" + String(email).trim().toLowerCase());
const makeEmailLookup = (email) => listEmailLookups(email)[0];

// The same idea for a gift card code
const listCodeLookups = (code) => listLookups("gift-code:" + String(code).trim().toUpperCase());
const makeCodeLookup = (code) => listCodeLookups(code)[0];

module.exports = {
  isProtected,
  protect,
  unprotect,
  readProtected,
  makeSeal,
  checkSeal,
  listEmailLookups,
  makeEmailLookup,
  listCodeLookups,
  makeCodeLookup,
};
