const { Schema, model } = require("mongoose");
const { protect, readProtected } = require("../security/dataProtection");

// Says which post, which writer and which field the text belongs to.
// It is part of the seal, so nobody can move a post to another writer in the database.
const placeOf = (post, field) => {
  const author = post.populated("author") || post.author;
  if (!author) throw new Error("Set the author before the text");
  return `Post:${post._id}:${author}:${field}`;
};

// Encrypted with ECC when it is set, decrypted when it is read
const encryptedField = (field) => ({
  type: String,
  required: true,
  set(value) {
    return protect(value, "content", placeOf(this, field));
  },
  get(saved) {
    if (!saved) return saved;
    return readProtected(saved, placeOf(this, field));
  },
});

const postSchema = new Schema(
  {
    author: { type: Schema.Types.ObjectId, ref: "User", required: true, immutable: true },
    title: encryptedField("title"),
    text: encryptedField("text"),
  },
  { timestamps: true, toJSON: { getters: true, virtuals: false } }
);

module.exports = model("Post", postSchema);
