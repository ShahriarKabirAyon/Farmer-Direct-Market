const { Schema, model } = require("mongoose");
const encryptedField = require("../security/encryptedField");
const addRowSeal = require("../security/rowSeal");

const orderItemSchema = new Schema(
  {
    product: {
      type: Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
    },
    price: {
      type: Number,
      required: true,
    },
    seller: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { _id: false }
);

const orderSchema = new Schema(
  {
    customer: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    items: [orderItemSchema],
    totalAmount: {
      type: Number,
      required: true,
    },
    paymentMethod: {
      type: String,
      default: "Cash on Delivery",
    },
    shippingAddress: encryptedField((order) => `Order:${order._id}:shippingAddress`, {
      required: true,
    }),
    deliverySlot: {
      type: String,
      enum: [
        "08:00 AM - 11:00 AM",
        "11:00 AM - 02:00 PM",
        "02:00 PM - 05:00 PM",
        "05:00 PM - 08:00 PM",
        "08:00 PM - 11:00 PM",
      ],
      required: true,
    },
    status: {
      type: String,
      enum: ["Pending", "Confirmed", "Shipped", "Delivered", "Cancelled"],
      default: "Pending",
    },
  },
  {
    timestamps: true,
    toJSON: {
      getters: true,
      virtuals: false,
      transform: (doc, result) => {
        delete result.rowSeal;
        return result;
      },
    },
  }
);

addRowSeal(orderSchema, {
  sealField: "rowSeal",
  fields: ["customer", "items", "totalAmount", "paymentMethod", "deliverySlot", "status"],
  textOf: (order) =>
    [
      "order",
      order._id,
      order.customer,
      ...Array.from(order.items, (item) =>
        [item.product, item.quantity, item.price, item.seller].join(":")
      ),
      order.totalAmount,
      order.paymentMethod,
      order.deliverySlot,
      order.status,
    ].join("|"),
});

module.exports = model("Order", orderSchema);
