// Key Management Module: makes, stores, shares and rotates all keys.
const { randomBytes } = require("crypto");
const Key = require("../models/Key");
const rsa = require("./rsa");
const ecc = require("./ecc");
const { sha256, createHmac, verifyHmac } = require("./hmac");

// Which key does which job
const PURPOSES = {
  user: "RSA", // name, email and other user information
  content: "ECC", // posts, addresses, chats
  mac: "HMAC", // the seal on encrypted data
  lookup: "HMAC", // finding a user or gift card without decrypting everything
};


let masterKey = null; // from .env, never saved in the database
let keys = []; // opened keys, kept only in memory

// ---------- 1. Master key ----------

const loadMasterKey = () => {
  if (!process.env.MASTER_KEY) {
    throw new Error(
      "MASTER_KEY is missing in .env. Run: node src/security/createMasterKey.js"
    );
  }

  try {
    masterKey = JSON.parse(
      Buffer.from(process.env.MASTER_KEY, "base64").toString("utf8")
    );
    masterKey.sealKey = sha256("key-seal:" + masterKey.privateKey.d).toString("hex");
  } catch {
    throw new Error("MASTER_KEY in .env is damaged. Restore it from your backup.");
  }
};

// ---------- 2. Generation ----------

const makeNewKey = (algorithm) => {
  if (algorithm === "RSA") return rsa.generateKeyPair();
  if (algorithm === "ECC") return ecc.generateKeyPair();
  return { publicKey: null, privateKey: randomBytes(32).toString("hex") }; // HMAC
};

// ---------- 3. Storage ----------

const sealText = (row) =>
  [row.purpose, row.version, row.algorithm, row.publicKey, row.encryptedSecret].join("|");

const saveNewKey = async (purpose, version) => {
  const algorithm = PURPOSES[purpose];
  const { publicKey, privateKey } = makeNewKey(algorithm);

  const row = {
    purpose,
    version,
    algorithm,
    publicKey: publicKey ? JSON.stringify(publicKey) : "",
    // the private key is encrypted with the master public key (RSA) before saving
    encryptedSecret: rsa.encrypt(JSON.stringify(privateKey), masterKey.publicKey),
  };
  row.seal = createHmac(sealText(row), masterKey.sealKey);

  await Key.create(row);
  keys.push({ purpose, version, algorithm, publicKey, privateKey });
};

const openSavedKey = (row) => {
  if (!verifyHmac(sealText(row), masterKey.sealKey, row.seal)) {
    throw new Error(
      `Key "${row.purpose}" version ${row.version} was changed, or MASTER_KEY is not the right one`
    );
  }

  return {
    purpose: row.purpose,
    version: row.version,
    algorithm: row.algorithm,
    publicKey: row.publicKey ? JSON.parse(row.publicKey) : null,
    privateKey: JSON.parse(rsa.decrypt(row.encryptedSecret, masterKey.privateKey)),
  };
};

// Runs once when the server starts
const initKeys = async () => {
  loadMasterKey();
  await Key.init(); // makes sure the unique index exists

  const rows = await Key.find().sort({ version: 1 });
  keys = rows.map(openSavedKey);

  for (const purpose of Object.keys(PURPOSES)) {
    if (!keys.some((key) => key.purpose === purpose)) {
      await saveNewKey(purpose, 1);
    }
  }

  const summary = Object.keys(PURPOSES).map((purpose) => {
    const key = getActiveKey(purpose);
    return `${purpose} v${key.version} (${key.algorithm})`;
  });
  console.log("Keys ready:", summary.join(", "));
};

// ---------- 4. Using keys ----------

// The newest version is used for new data
const getActiveKey = (purpose) => {
  const matching = keys.filter((key) => key.purpose === purpose);
  if (matching.length === 0) throw new Error(`No key for "${purpose}"`);
  return matching.reduce((a, b) => (b.version > a.version ? b : a));
};

// All versions of one key, the newest first
const getKeyVersions = (purpose) =>
  keys.filter((key) => key.purpose === purpose).sort((a, b) => b.version - a.version);

// Old versions are still needed to open old data
const getKey = (purpose, version) => {
  const key = keys.find((k) => k.purpose === purpose && k.version === version);
  if (!key) throw new Error(`No key for "${purpose}" version ${version}`);
  return key;
};

// ---------- 5. Distribution: only public keys ever leave the server ----------

const getPublicKeys = () =>
  Object.keys(PURPOSES)
    .map(getActiveKey)
    .filter((key) => key.publicKey)
    .map(({ purpose, version, algorithm, publicKey }) => ({
      purpose,
      version,
      algorithm,
      publicKey,
    }));

// For the admin page: which key does which job, and its version
const getKeyList = () =>
  Object.keys(PURPOSES).map((purpose) => {
    const { version, algorithm } = getActiveKey(purpose);
    return { purpose, algorithm, version };
  });

// ---------- 6. Rotation ----------

const rotateKey = async (purpose) => {
  if (!Object.hasOwn(PURPOSES, purpose)) {
    throw new Error("There is no key with this name");
  }

  const newVersion = getActiveKey(purpose).version + 1;
  await saveNewKey(purpose, newVersion);
  return newVersion;
};

module.exports = {
  initKeys,
  getActiveKey,
  getKeyVersions,
  getKey,
  getPublicKeys,
  getKeyList,
  rotateKey,
};
