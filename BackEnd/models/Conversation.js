import mongoose from "mongoose";

const conversationSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, index: true },
    participants: [
      { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    ],
    lastMessage: { type: mongoose.Schema.Types.ObjectId, ref: "Message" },
    lastMessageAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

export const conversationKey = (a, b) =>
  [String(a), String(b)].sort().join(":");

export default mongoose.model("Conversation", conversationSchema);
