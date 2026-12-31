const express = require("express");
const {
  getPosts,
  createPost,
  updatePost,
  deletePost,
} = require("../controllers/postController");
const { isLoggedIn } = require("../middlewares/authMiddleware");

const router = express.Router();

router.use(isLoggedIn); // every post route needs login

router.get("/", getPosts);
router.post("/", createPost);
router.put("/:id", updatePost);
router.delete("/:id", deletePost);

module.exports = router;
