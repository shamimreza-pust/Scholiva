import mongoose from "mongoose";

const quizSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String },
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
    classroomId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Classroom",
      index: true,
    },
    questions: [
      {
        question: { type: String, required: true, trim: true },
        type: { type: String, enum: ["mcq", "short"], default: "mcq" },
        options: [{ type: String }],
        // Only ever exposed to the quiz owner or after a student has submitted.
        answer: { type: String, required: true },
        // Optional rationale shown to students in the review after submission.
        explanation: { type: String, default: "", trim: true, maxlength: 2000 },
      },
    ],
    duration: { type: Number, required: true, min: 1 }, // seconds
    negativeMarking: { type: Number, default: 0.5, min: 0 },
    // Server-side attempt tracking: prevents unlimited retries and time tampering.
    attempts: [
      {
        studentId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
          required: true,
        },
        startedAt: { type: Date, default: Date.now },
      },
    ],
    results: [
      {
        studentId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
          required: true,
        },
        score: Number,
        submittedAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true },
);

quizSchema.index({ teacher: 1, createdAt: -1 });

export default mongoose.model("Quiz", quizSchema);
