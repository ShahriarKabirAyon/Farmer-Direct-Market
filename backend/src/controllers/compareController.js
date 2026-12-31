const CompareList = require("../models/CompareList");
const Product = require("../models/Product");
 
// The customer id comes from the login token (req.user), not from the request.
 
// Add a product to my compare list
const addToCompare = async (req, res) => {
  try {
    const { productId } = req.body;
    const customerId = req.user._id;
 
    const product = await Product.findById(productId);
 
    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }
 
    let list = await CompareList.findOne({ customerId });
 
    if (!list) {
      list = new CompareList({ customerId, selectedProducts: [] });
    }
 
    if (!list.selectedProducts.includes(productId)) {
      list.selectedProducts.push(productId);
    }
 
    await list.save();
 
    res.json({ message: "Added to compare" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};
 
// Remove a product from my compare list
const removeFromCompare = async (req, res) => {
  try {
    const { productId } = req.body;
 
    const list = await CompareList.findOne({ customerId: req.user._id });
 
    if (list) {
      list.selectedProducts = list.selectedProducts.filter(
        (id) => id.toString() !== productId
      );
 
      await list.save();
    }
 
    res.json({ message: "Removed from compare" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};
 
// See my compare list
const comparePrices = async (req, res) => {
  try {
    const list = await CompareList.findOne({
      customerId: req.user._id,
    }).populate("selectedProducts");
 
    if (!list) return res.json([]);
 
    // product.price is already the price after discount
    const comparison = list.selectedProducts.map((p) => ({
      _id: p._id,
      name: p.name,
      price: p.originalPrice || p.price,
      discount: p.discountPercentage || 0,
      finalPrice: p.price,
    }));
 
    res.json(comparison);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};
 
module.exports = {
  addToCompare,
  removeFromCompare,
  comparePrices,
};
 