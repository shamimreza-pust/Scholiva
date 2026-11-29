import Quiz from "../models/Quiz.js";
import Submission from "../models/Submission.js";
import { canAccessQuiz, isQuizOwner } from "../utils/access.js";
import { notify } from "../utils/notify.js";
import {
  isObjectId,
  validateSubmissionPayload,
} from "../utils/validation.js";

export const submitQuiz = async (req, res) => {
  try {
    const { quizId } = req.body || {};
    if (!isObjectId(quizId)) {
      return res.status(400).json({ message: "Invalid quiz id" });
    }

    const quiz = await Quiz.findById(quizId);
    if (!quiz) return res.status(404).json({ message: "Quiz not found" });
    if (!(await canAccessQuiz(req.user, quiz))) {
      return res.status(403).json({ message: "You cannot access this quiz" });
    }

    const existing = await Submission.findOne({
      student: req.user.id,
      quiz: quizId,
    });
    if (existing) return res.json(existing);

    const attempt = quiz.attempts.find(
      (a) => String(a.studentId) === String(req.user.id),
    );
    if (!attempt) {
      return res
        .status(403)
        .json({ message: "Open the quiz before submitting your answers" });
    }

    // The timer is enforced against the server-side start time, not the client.
    const elapsedSeconds =
      (Date.now() - new Date(attempt.startedAt).getTime()) / 1000;
    if (elapsedSeconds > quiz.duration + 10) {
      return res.status(400).json({ message: "Time limit exceeded" });
    }

    const { value, error } = validateSubmissionPayload(quiz, req.body);
    if (error) return res.status(400).json({ message: error });

    let score = 0;
    let correctCount = 0;
    const answers = value.answers.map((ans) => {
      const question = quiz.questions[ans.questionIndex];
      if (question.type === "mcq") {
        const isCorrect = question.answer === ans.selectedOption;
        if (isCorrect) {
          score += 1;
          correctCount += 1;
        } else if (ans.selectedOption) {
          score -= quiz.negativeMarking;
        }
        return {
          questionIndex: ans.questionIndex,
          selectedOption: ans.selectedOption,
          shortAnswer: null,
          isCorrect,
          needsGrading: false,
        };
      }
      // Short answers require manual review and never count as correct automatically.
      return {
        questionIndex: ans.questionIndex,
        selectedOption: null,
        shortAnswer: ans.shortAnswer,
        isCorrect: false,
        needsGrading: true,
      };
    });

    const submission = await Submission.create({
      student: req.user.id,
      quiz: quizId,
      answers,
      score,
      accuracy: Math.round((correctCount / quiz.questions.length) * 100),
      timeTaken: Math.min(Math.round(value.timeTaken), quiz.duration),
    });

    quiz.results.push({
      studentId: req.user.id,
      score,
      submittedAt: new Date(),
    });
    await quiz.save();

    return res.status(201).json(submission);
  } catch (err) {
    if (err.code === 11000 && isObjectId(req.body?.quizId)) {
      const existing = await Submission.findOne({
        student: req.user.id,
        quiz: req.body.quizId,
      });
      if (existing) return res.json(existing);
    }
    console.error("[submitQuiz]", err);
    return res.status(500).json({ message: "Could not submit quiz" });
  }
};

/** Teacher-owned manual grading for short-answer questions. */
export const gradeShortAnswer = async (req, res) => {
  try {
    const { id, questionIndex } = req.params;
    const { isCorrect } = req.body || {};
    if (!isObjectId(id) || !Number.isInteger(Number(questionIndex))) {
      return res.status(400).json({ message: "Invalid submission or question index" });
    }
    if (typeof isCorrect !== "boolean") {
      return res.status(400).json({ message: "isCorrect must be a boolean" });
    }

    const submission = await Submission.findById(id).populate({
      path: "quiz",
      select: "title teacher questions negativeMarking",
    });
    if (!submission) return res.status(404).json({ message: "Submission not found" });
    if (req.user.role !== "teacher" || !isQuizOwner(req.user, submission.quiz)) {
      return res.status(403).json({ message: "Only the quiz teacher can grade answers" });
    }

    const index = Number(questionIndex);
    const answer = submission.answers.find((a) => a.questionIndex === index);
    if (!answer || !answer.needsGrading) {
      return res.status(404).json({ message: "Answer is not awaiting grading" });
    }

    answer.isCorrect = isCorrect;
    answer.needsGrading = false;

    let score = 0;
    let correctCount = 0;
    submission.answers.forEach((a) => {
      const question = submission.quiz.questions[a.questionIndex];
      if (!question) return;
      if (question.type === "short") {
        if (a.isCorrect) {
          score += 1;
          correctCount += 1;
        }
      } else if (a.isCorrect) {
        score += 1;
        correctCount += 1;
      } else if (a.selectedOption) {
        score -= submission.quiz.negativeMarking;
      }
    });

    submission.score = score;
    submission.accuracy = Math.round((correctCount / submission.quiz.questions.length) * 100);
    await submission.save();

    await Quiz.updateOne(
      { _id: submission.quiz._id, "results.studentId": submission.student },
      { $set: { "results.$.score": score } },
    );

    await notify({
      recipient: submission.student,
      actor: req.user.id,
      type: "grade",
      entity: "Quiz",
      entityId: submission.quiz._id,
      message: `Your answer for "${submission.quiz.title}" was graded`,
      url: `/quiz/${submission.quiz._id}`,
    });

    return res.json(submission);
  } catch (err) {
    console.error("[gradeShortAnswer]", err);
    return res.status(500).json({ message: "Could not grade answer" });
  }
};

export const getMySubmissions = async (req, res) => {
  try {
    const submissions = await Submission.find({ student: req.user.id })
      .populate("quiz", "title")
      .sort({ createdAt: -1 });
    return res.json(submissions);
  } catch (err) {
    console.error("[getMySubmissions]", err);
    return res.status(500).json({ message: "Could not load submissions" });
  }
};

export const getSubmissionById = async (req, res) => {
  try {
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid submission id" });
    }
    const submission = await Submission.findById(req.params.id).populate({
      path: "quiz",
      select: "title teacher questions duration",
    });
    if (!submission) return res.status(404).json({ message: "Submission not found" });

    const isOwner = String(submission.student) === String(req.user.id);
    const isTeacher =
      req.user.role === "teacher" && isQuizOwner(req.user, submission.quiz);
    if (!isOwner && !isTeacher) {
      return res.status(403).json({ message: "Access denied" });
    }

    return res.json(submission);
  } catch (err) {
    console.error("[getSubmissionById]", err);
    return res.status(500).json({ message: "Could not load submission" });
  }
};

/** Teacher view: serial list of students marked-wise for one quiz. */
export const getQuizSubmissions = async (req, res) => {
  try {
    if (!isObjectId(req.params.quizId)) {
      return res.status(400).json({ message: "Invalid quiz id" });
    }
    const quiz = await Quiz.findById(req.params.quizId).select("teacher");
    if (!quiz) return res.status(404).json({ message: "Quiz not found" });
    if (!isQuizOwner(req.user, quiz)) {
      return res
        .status(403)
        .json({ message: "Only the teacher who created this quiz can view results" });
    }

    const submissions = await Submission.find({ quiz: req.params.quizId })
      .populate("student", "name email profilePicture")
      .sort({ score: -1 });
    return res.json(submissions);
  } catch (err) {
    console.error("[getQuizSubmissions]", err);
    return res.status(500).json({ message: "Could not load submissions" });
  }
};

export const getMySubmissionByQuiz = async (req, res) => {
  try {
    if (!isObjectId(req.params.quizId)) {
      return res.status(400).json({ message: "Invalid quiz id" });
    }
    const submission = await Submission.findOne({
      student: req.user.id,
      quiz: req.params.quizId,
    }).populate({
      path: "quiz",
      select: "title teacher questions duration",
    });
    if (!submission) {
      return res.status(404).json({ message: "Submission not found" });
    }
    return res.json(submission);
  } catch (err) {
    console.error("[getMySubmissionByQuiz]", err);
    return res.status(500).json({ message: "Could not load submission" });
  }
};
