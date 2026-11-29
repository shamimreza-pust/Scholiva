import mongoose from "mongoose";

const submissionSchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    quiz: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Quiz",
      required: true,
    },
    answers: [
      {
        questionIndex: { type: Number, required: true },
        selectedOption: String,
        shortAnswer: String,
        isCorrect: { type: Boolean, default: false },
        // Short answers are not auto-graded; a teacher reviews them manually.
        needsGrading: { type: Boolean, default: false },
      },
    ],
    score: { type: Number, required: true },
    accuracy: { type: Number, default: 0 },
    timeTaken: { type: Number, default: 0 }, // seconds
  },
  { timestamps: true },
);

submissionSchema.index({ student: 1, quiz: 1 }, { unique: true });
submissionSchema.index({ quiz: 1, score: -1 });

export default mongoose.model("Submission", submissionSchema);
