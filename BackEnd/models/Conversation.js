import mongoose from "mongoose";

const conversationSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, index: true },
    participants: [
      { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    ],
    lastMessage: { type: mongoose.Schema.Types.ObjectId, ref: "Message" },
    lastMessageAt: { type: Date, default: Date.now },
    // Per-user soft delete: a conversation is only hidden for whoever deleted
    // it, never removed for the other participant.
    deletedFor: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  },
  { timestamps: true },
);

conversationSchema.index({ participants: 1, lastMessageAt: -1 });

export const conversationKey = (a, b) =>
  [String(a), String(b)].sort().join(":");

export default mongoose.model("Conversation", conversationSchema);
