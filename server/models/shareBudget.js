import mongoose from "mongoose";

const schema = new mongoose.Schema({
    _id: String,
    bytes: { type: Number, default: 0 },
    expiresAt: { type: Date, expires: 0 }
});

export default mongoose.model("ShareBudget", schema);
