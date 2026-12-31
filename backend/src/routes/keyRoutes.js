const express = require("express");
const { isLoggedIn } = require("../middlewares/authMiddleware");
const authorizeRoles = require("../middlewares/roleMiddleware");
const { getPublicKeys, getKeyList, rotateKey } = require("../security/keyManager");
const { reEncryptAll } = require("../security/savedData");

const router = express.Router();

// Distribution: anyone may see public keys, because they can only lock data
router.get("/public", (req, res) => {
  res.json(getPublicKeys());
});

// Which keys are in use. No secret part is sent, not even to the admin.
router.get("/", isLoggedIn, authorizeRoles("admin"), (req, res) => {
  res.json(getKeyList());
});

let isRotating = false;

// Rotation: make a new key, then lock all saved data again with it
router.post("/rotate/:purpose", isLoggedIn, authorizeRoles("admin"), async (req, res) => {
  if (isRotating) {
    return res.status(409).json({ message: "Another rotation is still running" });
  }

  isRotating = true;
  try {
    const version = await rotateKey(req.params.purpose);
    const { updated, skipped } = await reEncryptAll();
    res.json({
      message: `New key is ready (version ${version}). Encrypted again: ${updated}. Skipped: ${skipped}.`,
      purpose: req.params.purpose,
      version,
      updated,
      skipped,
    });
  } catch (error) {
    res.status(400).json({ message: error.message });
  } finally {
    isRotating = false;
  }
});

module.exports = router;
