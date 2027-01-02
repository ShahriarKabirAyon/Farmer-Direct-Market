// A seal (HMAC) for values that must stay readable but must not be changed secretly,
// such as an order total or a gift card balance.
const { makeSeal, checkSeal } = require("./dataProtection");

// sealField : where the seal is saved in the row
// fields    : a new seal is made when one of these changes
// textOf    : turns the row into one line of text. This text gets the seal.
const addRowSeal = (schema, { sealField, fields, textOf }) => {
  schema.add({ [sealField]: { type: String, default: "" } });

  schema.pre("save", function () {
    if (this.isNew || fields.some((field) => this.isModified(field))) {
      this[sealField] = makeSeal(textOf(this));
    }
  });

  const isGood = (row) => checkSeal(textOf(row), row[sealField]);
  schema.statics.getRowSeal = () => ({ sealField, textOf, isGood });

  // Both functions read the row exactly as it is saved in the database.
  // Always call isRowGenuine before changing a row, or changed data would get a new, good seal.
  schema.statics.isRowGenuine = async function (id) {
    const row = await this.collection.findOne({ _id: id });
    return Boolean(row) && isGood(row);
  };

  schema.statics.findChangedRows = async function (ids) {
    const rows = await this.collection.find({ _id: { $in: ids } }).toArray();
    return new Set(rows.filter((row) => !isGood(row)).map((row) => String(row._id)));
  };
};

module.exports = addRowSeal;
