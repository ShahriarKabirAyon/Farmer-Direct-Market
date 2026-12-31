const { isValidObjectId } = require("mongoose");
const Post = require("../models/Post");

const TITLE_LIMIT = 80;
const TEXT_LIMIT = 500; // ECC is slow, so posts are kept short
const POSTS_PER_PAGE = 5;

// Checks what the user typed. Returns an error message, or null when all is fine.
const checkInput = ({ title, text }) => {
  if (typeof title !== "string" || typeof text !== "string" || !title.trim() || !text.trim()) {
    return "Title and text are required";
  }
  if (title.trim().length > TITLE_LIMIT) return `Title can have at most ${TITLE_LIMIT} characters`;
  if (text.trim().length > TEXT_LIMIT) return `Text can have at most ${TEXT_LIMIT} characters`;
  return null;
};

const findPost = (id) => (isValidObjectId(id) ? Post.findById(id) : null);

const isAuthor = (post, user) => post.author.equals(user._id);

const getPosts = async (req, res, next) => {
  try {
    const total = await Post.countDocuments();
    const totalPages = Math.max(1, Math.ceil(total / POSTS_PER_PAGE));
    const page = Math.min(Math.max(1, parseInt(req.query.page, 10) || 1), totalPages);

    const posts = await Post.find()
      .sort({ _id: -1 })
      .skip((page - 1) * POSTS_PER_PAGE)
      .limit(POSTS_PER_PAGE)
      .populate("author", "name role");

    res.status(200).json({ posts, page, totalPages });
  } catch (error) {
    next(error);
  }
};

const createPost = async (req, res, next) => {
  try {
    const problem = checkInput(req.body);
    if (problem) return res.status(400).json({ message: problem });

    // the writer always comes from the login token, never from the request
    const post = new Post({ author: req.user._id });
    post.title = req.body.title.trim();
    post.text = req.body.text.trim();
    await post.save();

    res.status(201).json({ message: "Post created", post });
  } catch (error) {
    next(error);
  }
};

// Only the writer can edit. Not even the admin can change someone else's words.
const updatePost = async (req, res, next) => {
  try {
    const post = await findPost(req.params.id);
    if (!post) return res.status(404).json({ message: "Post not found" });
    if (!isAuthor(post, req.user)) {
      return res.status(403).json({ message: "You can edit only your own post" });
    }

    const problem = checkInput(req.body);
    if (problem) return res.status(400).json({ message: problem });

    post.title = req.body.title.trim();
    post.text = req.body.text.trim();
    await post.save();

    res.status(200).json({ message: "Post updated", post });
  } catch (error) {
    next(error);
  }
};

// The writer can delete their own post, and the admin can remove any post
const deletePost = async (req, res, next) => {
  try {
    const post = await findPost(req.params.id);
    if (!post) return res.status(404).json({ message: "Post not found" });
    if (!isAuthor(post, req.user) && req.user.role !== "admin") {
      return res.status(403).json({ message: "You can delete only your own post" });
    }

    await post.deleteOne();
    res.status(200).json({ message: "Post deleted" });
  } catch (error) {
    next(error);
  }
};

module.exports = { getPosts, createPost, updatePost, deletePost };
