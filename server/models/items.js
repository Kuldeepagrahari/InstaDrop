import mongoose from "mongoose";

const itemSchema = new mongoose.Schema({
  roomId: {
    type: String,
    required: true,
    index: true
  },

  type: {
    type: String,
    enum: ["text", "file"],
    default: "text"
  },

  content: {
    type: String,
    required() { return this.type === "text"; }
  },

  fileName: String,
  fileSize: Number,
  fileData: { type: Buffer, select: false },
  senderName: String,
  expiresAt: { type: Date, expires: 0 },

  createdAt: {
    type: Date,
    default: Date.now
  }
});
itemSchema.index({ roomId: 1, createdAt: -1 });
const Item = mongoose.model("Item", itemSchema);
export default Item;
