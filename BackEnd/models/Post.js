import mongoose from "mongoose";

const commentSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  content: { type: String, required: true, maxlength: 1000 },
  createdAt: { type: Date, default: Date.now },
});

const postSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    content: { type: String, required: true, trim: true, maxlength: 10000 },
    teacher: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    visibility: {
      type: String,
      enum: ["public", "protected", "private"],
      default: "public",
    },
    classroomId: { type: mongoose.Schema.Types.ObjectId, ref: "Classroom" },
    hashtags: [{ type: String, index: true }],
    media: [{ type: String }],
    views: { type: Number, default: 0 },
    likes: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    dislikes: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    shares: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    isShared: { type: Boolean, default: false },
    parentPost: { type: mongoose.Schema.Types.ObjectId, ref: "Post" },
    edited: { type: Boolean, default: false },
    comments: [commentSchema],
  },
  { timestamps: true },
);

postSchema.index({ createdAt: -1 });
postSchema.index({ hashtags: 1, createdAt: -1 });

export default mongoose.model("Post", postSchema);
