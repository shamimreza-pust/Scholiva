import Classroom from "../models/Classroom.js";
import User from "../models/User.js";

/** Works for ObjectIds, id strings and populated documents alike. */
const idOf = (value) => (value && value._id ? String(value._id) : String(value));

/**
 * Single source of truth for quiz visibility.
 * - public: everyone
 * - protected: the teacher's accepted connections
 * - private: teacher or students of the linked classroom
 */
export const canAccessQuiz = async (user, quiz) => {
  if (!user || !quiz) return false;
  const userId = String(user.id);
  if (idOf(quiz.teacher) === userId) return true;
  if (quiz.visibility === "public") return true;

  if (quiz.visibility === "protected") {
    const dbUser = await User.findById(userId).select("connections");
    return Boolean(
      dbUser &&
        dbUser.connections.some((id) => String(id) === idOf(quiz.teacher)),
    );
  }

  if (quiz.visibility === "private") {
    if (!quiz.classroomId) return false;
    const classroom = await Classroom.findById(idOf(quiz.classroomId)).select(
      "teacher students",
    );
    if (!classroom) return false;
    if (String(classroom.teacher) === userId) return true;
    return classroom.students.some((id) => String(id) === userId);
  }

  return false;
};

/**
 * Build a student-safe quiz payload: no answer keys, no other students'
 * scores/attempt metadata. `alreadySubmitted` / `hasAttempted` are added by
 * the controllers so the UI keeps working.
 */
export const stripAnswers = (quiz) => {
  const obj = typeof quiz.toObject === "function" ? quiz.toObject() : quiz;
  const { results, attempts, ...safe } = obj;
  return {
    ...safe,
    questions: (obj.questions || []).map(
      ({ answer, explanation, ...question }) => question,
    ),
  };
};

export const isQuizOwner = (user, quiz) =>
  Boolean(user && quiz && idOf(quiz.teacher) === String(user.id));
