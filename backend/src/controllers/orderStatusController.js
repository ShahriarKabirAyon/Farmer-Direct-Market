const { isValidObjectId } = require("mongoose");
const Order = require("../models/Order");
const OrderStatusTracker = require("../models/OrderStatusTracker");
 
const STATUSES = ["Pending", "Confirmed", "Shipped", "Delivered", "Cancelled"];
 
// Update Status (admin only, checked in the route file)
const updateStatus = async (req, res) => {
  try {
    const { orderId, status } = req.body;
 
    if (!orderId || !status) {
      return res.status(400).json({
        message: "orderId and status required"
      });
    }

    const order = isValidObjectId(orderId) ? await Order.findById(orderId) : null;
    if (!order) return res.status(404).json({ message: "Order not found" });

    if (!STATUSES.includes(status)) {
      return res.status(400).json({ message: `Status must be one of: ${STATUSES.join(", ")}` });
    }

    // never save a changed order: it would get a new, good seal
    if (!(await Order.isRowGenuine(order._id))) {
      return res.status(409).json({ message: "This order was changed outside the app" });
    }

    order.status = status; // the order gets a new seal
    await order.save();
 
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
    const { orderId } = req.params;
    const order = isValidObjectId(orderId) ? await Order.findById(orderId) : null;
    const mayRead = order && (order.customer.equals(req.user._id) || req.user.role === "admin");
 
    if (!mayRead) {
      return res.status(404).json({ message: "Order status not found" });
    }
 
    const tracker = await OrderStatusTracker.findOne({
      orderId: req.params.orderId
    });
 
    if (!(await Order.isRowGenuine(order._id))) {
      return res.status(409).json({ message: "This order was changed outside the app" });
    }
 
    if (!tracker) {
      return res.status(404).json({
        message: "Order status not found"
      });
    }
 
    res.json({
      currentStatus: order.status, // protected by the seal of the order
      statusHistory: tracker.statusHistory || []
    });
 
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
};
 
module.exports = { updateStatus, getStatus };