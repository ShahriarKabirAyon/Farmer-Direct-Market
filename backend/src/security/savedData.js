// Knows every encrypted value in the database.
// Used after a key rotation, and once to encrypt data from before encryption was added.
const User = require("../models/User");
const Post = require("../models/Post");
const Order = require("../models/Order");
const Chat = require("../models/Chat");
const Review = require("../models/Review");
const GiftCard = require("../models/GiftCard");
const { getActiveKey } = require("./keyManager");
const { isProtected, protect, unprotect, makeSeal, checkSeal } = require("./dataProtection");

// Each value: its path in the row, the saved text, and the place used in its seal.
// The places must be the same as in the models.
const field = (model, row, name) => ({
  path: name,
  saved: row[name],
  place: `${model}:${row._id}:${name}`,
});

const tables = [
  {
    model: User,
    purpose: "user",
    values: (row) => 
      ["name", "email", "phone", "twoStepSecret"].map((name) => field("User", row, name)),
  },
  {
    model: Post,
    purpose: "content",
    values: (row) =>
      ["title", "text"].map((name) => ({
        path: name,
        saved: row[name],
        place: `Post:${row._id}:${row.author}:${name}`,
      })),
  },
  {
    model: Order,
    purpose: "content",
    values: (row) => [field("Order", row, "shippingAddress")],
  },
  {
    model: Chat,
    purpose: "content",
    values: (row) =>
      (row.messages || []).map((message, index) => ({
        path: `messages.${index}.text`,
        saved: message.text,
        place: `Message:${message._id}:${message.sender}:text`,
      })),
  },
  {
    model: Review,
    purpose: "content",
    values: (row) => [
      field("Review", row, "comment"),
      {
        path: "sellerReply.text",
        saved: row.sellerReply?.text,
        place: `Review:${row._id}:sellerReply`,
      },
    ],
  },
  {
    model: GiftCard,
    purpose: "content",
    values: (row) =>
      ["recipientName", "recipientEmail", "message", "code"].map((name) => field("GiftCard", row, name)),
  },
];

// Changes one value, but only if nobody else changed it in the meantime
const replaceValue = async (model, row, path, oldValue, newValue) => {
  const result = await model.collection.updateOne(
    { _id: row._id, [path]: oldValue },
    { $set: { [path]: newValue } }
  );
  return result.modifiedCount;
};

// Encrypts a text again and opens it once, to be sure nothing is lost
const lockAgain = (text, purpose, place) => {
  const locked = protect(text, purpose, place);
  if (unprotect(locked, place) !== text) throw new Error(`Test decryption failed for ${place}`);
  return locked;
};

const usesNewestKeys = (saved) => {
  const [, purpose, keyVersion, macVersion] = saved.split(":");
  return (
    Number(keyVersion) === getActiveKey(purpose).version &&
    Number(macVersion) === getActiveKey("mac").version
  );
};

// After a rotation: open everything with the old key and lock it with the newest key.
// A value with a wrong seal is left alone, so changed data never gets a new, good seal.
const reEncryptAll = async () => {
  const result = { updated: 0, skipped: 0 };

  for (const { model, purpose, values } of tables) {
    for await (const row of model.collection.find()) {
      for (const { path, saved, place } of values(row)) {
        if (!saved) continue;

        try {
          if (isProtected(saved) && usesNewestKeys(saved)) continue;
          const locked = lockAgain(unprotect(saved, place), purpose, place);
          result.updated += await replaceValue(model, row, path, saved, locked);
        } catch (error) {
          console.error("⚠️ Not re-encrypted:", error.message);
          result.skipped++;
        }
      }
    }
  }

  // the seal on password and role also gets the newest mac key
  for await (const row of User.collection.find()) {
    const text = User.accountText(row);
    if (!checkSeal(text, row.accountSeal)) {
      result.skipped++;
    } else if (Number(row.accountSeal.split(":")[0]) !== getActiveKey("mac").version) {
      result.updated += await replaceValue(User, row, "accountSeal", row.accountSeal, makeSeal(text));
    }
  }

  return result;
};

// Only for data from before encryption was added. Encrypted values are skipped.
const encryptPlainData = async () => {
  const result = { encrypted: 0, alreadyEncrypted: 0 };

  for (const { model, purpose, values } of tables) {
    if (model === User) continue; // encryptOldUsers.js did the users

    for await (const row of model.collection.find()) {
      for (const { path, saved, place } of values(row)) {
        if (!saved) continue;

        if (isProtected(saved)) {
          result.alreadyEncrypted++;
        } else {
          const locked = lockAgain(saved, purpose, place);
          result.encrypted += await replaceValue(model, row, path, saved, locked);
        }
      }
    }
  }

  return result;
};

// Opens every saved value and changes nothing. Returns one line of numbers per collection.
const checkEverything = async () => {
  const report = [];

  for (const { model, values } of tables) {
    const line = { collection: model.collection.name, rows: 0, encrypted: 0, problems: [] };

    for await (const row of model.collection.find()) {
      line.rows++;
      for (const { path, saved, place } of values(row)) {
        if (!saved) continue;
        try {
          unprotect(saved, place); // checks the seal, then decrypts
          line.encrypted++;
        } catch (error) {
          line.problems.push(`${row._id} ${path}: ${error.message}`);
        }
      }
      if (model === User && !checkSeal(User.accountText(row), row.accountSeal)) {
        line.problems.push(`${row._id}: password, role or ban status was changed outside the app`);
      }
    }
    report.push(line);
  }

  return report;
};

module.exports = { reEncryptAll, encryptPlainData, checkEverything };
