const Order = require("../models/Order");
const OrderStatusTracker = require("../models/OrderStatusTracker");
 
// Update Status (admin only, checked in the route file)
const updateStatus = async (req, res) => {
  try {
    const { orderId, status } = req.body;
 
    if (!orderId || !status) {
      return res.status(400).json({
        message: "orderId and status required"
      });
    }
 
    let tracker = await OrderStatusTracker.findOne({ orderId });
 
    if (!tracker) {
      tracker = new OrderStatusTracker({
        orderId,
        statusHistory: []
      });
    }
 
    tracker.currentStatus = status;
 
    tracker.statusHistory.push({
      status,
      date: new Date()
    });
 
    tracker.updatedAt = new Date();
 
    await tracker.save();
 
    res.json({
      success: true,
      tracker
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
};
 
// Get Status (only the order owner or an admin)
const getStatus = async (req, res) => {
  try {
    const order = await Order.findById(req.params.orderId);
    const isOwner = order && order.customer.equals(req.user._id);
 
    if (!isOwner && req.user.role !== "admin") {
      return res.status(404).json({ message: "Order status not found" });
    }
 
    const tracker = await OrderStatusTracker.findOne({
      orderId: req.params.orderId
    });
 
    if (!tracker) {
      return res.status(404).json({
        message: "Order status not found"
      });
    }
 
    res.json({
      currentStatus: tracker.currentStatus,
      statusHistory: tracker.statusHistory || []
    });
 
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
};
 
module.exports = { updateStatus, getStatus };