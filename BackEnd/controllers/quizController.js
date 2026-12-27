import Classroom from "../models/Classroom.js";
import Quiz from "../models/Quiz.js";
import Submission from "../models/Submission.js";
import User from "../models/User.js";
import { canAccessQuiz, isQuizOwner, stripAnswers } from "../utils/access.js";
import { notifyMany } from "../utils/notify.js";
import { isObjectId, validateQuizPayload } from "../utils/validation.js";

const ensureClassroomOwnership = async (classroomId, userId) => {
  if (!isObjectId(classroomId)) return "Invalid classroom";
  const classroom = await Classroom.findById(classroomId);
  if (!classroom || String(classroom.teacher) !== String(userId)) {
    return "Classroom not found or not owned by you";
  }
  return null;
};

export const createQuiz = async (req, res) => {
  try {
    if (req.user.role !== "teacher") {
      return res.status(403).json({ message: "Only teachers can create quizzes" });
    }
    const { value, error } = validateQuizPayload(req.body);
    if (error) return res.status(400).json({ message: error });

    if (value.visibility === "private") {
      const problem = await ensureClassroomOwnership(value.classroomId, req.user.id);
      if (problem) return res.status(403).json({ message: problem });
    }

    const quiz = await Quiz.create({ ...value, teacher: req.user.id });
    // Only notify people who can actually open the quiz:
    // public -> followers, protected -> connections, private -> nobody.
    if (quiz.visibility !== "private") {
      const teacher = await User.findById(req.user.id).select(
        "followers connections name",
      );
      const recipients =
        quiz.visibility === "public"
          ? teacher?.followers || []
          : teacher?.connections || [];
      await notifyMany({
        recipients,
        actor: req.user.id,
        type: "post",
        entity: "Quiz",
        entityId: quiz._id,
        message: `${teacher?.name || "A teacher"} published a new quiz: ${quiz.title}`,
        url: `/quiz/${quiz._id}`,
      });
    }
    return res.status(201).json(quiz);
  } catch (err) {
    console.error("[createQuiz]", err);
    return res.status(500).json({ message: "Could not create quiz" });
  }
};

export const getQuizzes = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("connections");
    if (!user) return res.status(401).json({ message: "User not found" });

    const myClassrooms = await Classroom.find({ students: req.user.id }).select("_id");
    const classroomIds = myClassrooms.map((c) => c._id);

    const quizzes = await Quiz.find({
      $or: [
        { teacher: req.user.id },
        { visibility: "public" },
        { visibility: "protected", teacher: { $in: user.connections } },
        { visibility: "private", classroomId: { $in: classroomIds } },
      ],
    })
      .populate("teacher", "name")
      .sort({ createdAt: -1 })
      .limit(200);

    // The list endpoint must not hand out answer keys either.
    const payload = quizzes.map((quiz) => {
      const plain = quiz.toObject();
      const safe =
        req.user.role === "teacher" && isQuizOwner(req.user, quiz)
          ? plain
          : stripAnswers(quiz);
      return {
        ...safe,
        hasSubmitted: quiz.results.some(
          (r) => String(r.studentId) === String(req.user.id),
        ),
        hasAttempted: quiz.attempts.some(
          (a) => String(a.studentId) === String(req.user.id),
        ),
      };
    });

    return res.json(payload);
  } catch (err) {
    console.error("[getQuizzes]", err);
    return res.status(500).json({ message: "Could not load quizzes" });
  }
};

export const getTeacherQuizzes = async (req, res) => {
  try {
    const quizzes = await Quiz.find({ teacher: req.user.id }).sort({ createdAt: -1 });
    return res.json(quizzes);
  } catch (err) {
    console.error("[getTeacherQuizzes]", err);
    return res.status(500).json({ message: "Could not load quizzes" });
  }
};

export const updateQuiz = async (req, res) => {
  try {
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid quiz id" });
    }
    const quiz = await Quiz.findById(req.params.id);
    if (!quiz) return res.status(404).json({ message: "Quiz not found" });
    if (req.user.role !== "teacher" || !isQuizOwner(req.user, quiz)) {
      return res
        .status(403)
        .json({ message: "Only the teacher who created this quiz can edit it" });
    }

    const { value, error } = validateQuizPayload(req.body);
    if (error) return res.status(400).json({ message: error });

    if (value.visibility === "private") {
      const problem = await ensureClassroomOwnership(value.classroomId, req.user.id);
      if (problem) return res.status(403).json({ message: problem });
    }

    Object.assign(quiz, value);
    await quiz.save();
    return res.json(quiz);
  } catch (err) {
    console.error("[updateQuiz]", err);
    return res.status(500).json({ message: "Could not update quiz" });
  }
};

export const deleteQuiz = async (req, res) => {
  try {
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid quiz id" });
    }
    const quiz = await Quiz.findById(req.params.id);
    if (!quiz) return res.status(404).json({ message: "Quiz not found" });
    if (req.user.role !== "teacher" || !isQuizOwner(req.user, quiz)) {
      return res.status(403).json({ message: "Only the quiz owner can delete it" });
    }
    await Submission.deleteMany({ quiz: quiz._id });
    await quiz.deleteOne();
    return res.json({ message: "Quiz deleted" });
  } catch (err) {
    console.error("[deleteQuiz]", err);
    return res.status(500).json({ message: "Could not delete quiz" });
  }
};

export const getQuizById = async (req, res) => {
  try {
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid quiz id" });
    }
    const quiz = await Quiz.findById(req.params.id);
    if (!quiz) return res.status(404).json({ message: "Quiz not found" });

    // Visibility is enforced here as well as in the list endpoint.
    if (!(await canAccessQuiz(req.user, quiz))) {
      return res.status(404).json({ message: "Quiz not found" });
    }

    const owner = isQuizOwner(req.user, quiz);
    const hasSubmitted = quiz.results.some(
      (r) => String(r.studentId) === String(req.user.id),
    );
    if (!owner && req.user.role === "student" && !hasSubmitted) {
      // Starting an attempt is recorded server-side so the timer cannot be trusted to the client.
      let attempt = quiz.attempts.find(
        (a) => String(a.studentId) === String(req.user.id),
      );
      if (!attempt) {
        quiz.attempts.push({ studentId: req.user.id, startedAt: new Date() });
        await quiz.save();
        attempt = quiz.attempts[quiz.attempts.length - 1];
      }
      return res.json({
        ...stripAnswers(quiz),
        alreadySubmitted: false,
        hasAttempted: true,
        startedAt: attempt.startedAt,
      });
    }

    return res.json({
      ...(owner ? quiz.toObject() : stripAnswers(quiz)),
      alreadySubmitted: hasSubmitted,
      hasAttempted: quiz.attempts.some(
        (a) => String(a.studentId) === String(req.user.id),
      ),
    });
  } catch (err) {
    console.error("[getQuizById]", err);
    return res.status(500).json({ message: "Could not load quiz" });
  }
};
