import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
  {
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    type: {
      type: String,
      enum: [
        "follow",
        "like",
        "dislike",
        "comment",
        "reply",
        "share",
        "mention",
        "post",
        "connection_request",
        "connection_accepted",
        "join_request",
        "grade",
        "message",
        "system",
      ],
      default: "system",
    },
    entity: {
      type: String,
      enum: ["Post", "User", "Classroom", "Quiz", "Submission", "System"],
      default: "System",
    },
    entityId: { type: mongoose.Schema.Types.ObjectId },
    message: { type: String, required: true, maxlength: 300 },
    url: { type: String, default: "" },
    read: { type: Boolean, default: false, index: true },
    readAt: { type: Date },
  },
  { timestamps: true },
);

notificationSchema.index({ recipient: 1, read: 1, createdAt: -1 });

export default mongoose.model("Notification", notificationSchema);
