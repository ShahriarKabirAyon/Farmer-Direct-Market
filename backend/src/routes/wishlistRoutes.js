const express = require("express");
const { isLoggedIn } = require("../middlewares/authMiddleware");
const authorizeRoles = require("../middlewares/roleMiddleware");
const Wishlist = require("../models/Wishlist");
const Product = require("../models/Product");
 
const router = express.Router();
 
// Important idea: the user id always comes from the login token (req.user),
// never from the request body or the address. So nobody can act as someone else.
 
// Customer adds a product to their own wishlist
router.post("/add", isLoggedIn, authorizeRoles("customer"), async (req, res) => {
  const { productId } = req.body;
  const userId = req.user._id;
 
  try {
    const product = await Product.findById(productId);
 
    if (!product) {
      return res.status(404).json({ msg: "Product not found" });
    }
 
    const exists = await Wishlist.findOne({ user: userId, product: productId });
 
    if (exists) {
      return res.status(400).json({ msg: "Already wished" });
    }
 
    await Wishlist.create({ user: userId, product: productId });
 
    await Product.findByIdAndUpdate(productId, {
      $inc: { wishlistCount: 1 },
    });
 
    res.json({ msg: "Added to wishlist" });
  } catch (err) {
    console.error("Add wishlist error:", err);
    res.status(500).json({ msg: "Server error" });
  }
});
 
// Customer removes a product from their own wishlist
router.post("/remove", isLoggedIn, authorizeRoles("customer"), async (req, res) => {
  const { productId } = req.body;
 
  try {
    const deleted = await Wishlist.findOneAndDelete({
      user: req.user._id,
      product: productId,
    });
 
    if (deleted) {
      await Product.findByIdAndUpdate(productId, {
        $inc: { wishlistCount: -1 },
      });
    }
 
    res.json({ msg: "Removed from wishlist" });
  } catch (err) {
    console.error("Remove wishlist error:", err);
    res.status(500).json({ msg: "Server error" });
  }
});
 
// Seller sees wishlist counts for their own products
router.get("/seller/my-stats", isLoggedIn, authorizeRoles("seller"), async (req, res) => {
  try {
    const products = await Product.find({ seller: req.user._id }).select(
      "name wishlistCount price stock"
    );
 
    res.json(products);
  } catch (err) {
    console.error("Seller wishlist stats error:", err);
    res.status(500).json({ msg: "Server error" });
  }
});
 
// Customer sees their own wishlist
router.get("/my", isLoggedIn, authorizeRoles("customer"), async (req, res) => {
  try {
    const items = await Wishlist.find({ user: req.user._id }).populate("product");
 
    res.json(items);
  } catch (err) {
    console.error("Get wishlist error:", err);
    res.status(500).json({ msg: "Server error" });
  }
});
 
module.exports = router;
 