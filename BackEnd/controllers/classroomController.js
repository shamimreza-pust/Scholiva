import Classroom from "../models/Classroom.js";
import Post from "../models/Post.js";
import Quiz from "../models/Quiz.js";
import Submission from "../models/Submission.js";
import User from "../models/User.js";
import { stripAnswers } from "../utils/access.js";
import { notify } from "../utils/notify.js";
import { isObjectId } from "../utils/validation.js";

export const createClassroom = async (req, res) => {
  try {
    if (req.user.role !== "teacher") {
      return res.status(403).json({ message: "Only teachers can create classrooms" });
    }
    const { name, description, admissionQuestions } = req.body || {};
    if (typeof name !== "string" || !name.trim() || name.trim().length > 200) {
      return res.status(400).json({ message: "A valid classroom name is required" });
    }
    if (
      description !== undefined &&
      (typeof description !== "string" || description.trim().length > 2000)
    ) {
      return res.status(400).json({ message: "Description must be at most 2000 characters" });
    }
    if (
      admissionQuestions !== undefined &&
      (!Array.isArray(admissionQuestions) ||
        admissionQuestions.length > 20 ||
        admissionQuestions.some(
          (q) => typeof q !== "string" || !q.trim() || q.trim().length > 500,
        ))
    ) {
      return res.status(400).json({ message: "Invalid admission questions" });
    }

    const classroom = await Classroom.create({
      name: name.trim(),
      description: typeof description === "string" ? description.trim() : "",
      admissionQuestions: (admissionQuestions || []).map((q) => q.trim()),
      teacher: req.user.id,
    });
    return res.status(201).json(classroom);
  } catch (err) {
    console.error("[createClassroom]", err);
    return res.status(500).json({ message: "Could not create classroom" });
  }
};

export const getClassrooms = async (req, res) => {
  try {
    const classrooms = await Classroom.find({ teacher: req.user.id })
      .populate({ path: "students", select: "name email profilePicture", model: "User" })
      .populate({ path: "requests.student", select: "name email profilePicture", model: "User" });
    return res.json(classrooms);
  } catch (err) {
    console.error("[getClassrooms]", err);
    return res.status(500).json({ message: "Could not load classrooms" });
  }
};

export const getClassroomById = async (req, res) => {
  try {
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid classroom id" });
    }
    const classroom = await Classroom.findById(req.params.id)
      .populate("teacher", "name profilePicture")
      .populate({ path: "students", select: "name email profilePicture", model: "User" })
      .populate({ path: "requests.student", select: "name email profilePicture", model: "User" });

    if (!classroom) return res.status(404).json({ message: "Classroom not found" });
    if (!classroom.teacher) {
      return res.status(404).json({ message: "Classroom owner no longer exists" });
    }

    const isTeacher = String(classroom.teacher._id) === String(req.user.id);
    const isStudent = classroom.students.some(
      (s) => String(s._id) === String(req.user.id),
    );
    const hasRequested = classroom.requests.some(
      (r) => r.student && String(r.student._id) === String(req.user.id),
    );

    if (!isTeacher && !isStudent) {
      return res.json({
        _id: classroom._id,
        name: classroom.name,
        description: classroom.description,
        teacher: classroom.teacher,
        isMember: false,
        hasRequested,
        admissionQuestions: classroom.admissionQuestions,
      });
    }

    const [quizzes, posts] = await Promise.all([
      Quiz.find({ classroomId: req.params.id }).sort({ createdAt: -1 }),
      Post.find({ classroomId: req.params.id })
        .populate("teacher", "name profilePicture")
        .sort({ createdAt: -1 }),
    ]);

    let myRank = "N/A";
    if (isStudent && quizzes.length) {
      const submissions = await Submission.find({
        quiz: { $in: quizzes.map((q) => q._id) },
      }).select("student score");
      const totals = new Map();
      submissions.forEach((sub) => {
        const id = String(sub.student);
        totals.set(id, (totals.get(id) || 0) + sub.score);
      });
      const ranked = [...totals.entries()].sort((a, b) => b[1] - a[1]);
      const index = ranked.findIndex(([id]) => id === String(req.user.id));
      if (index >= 0) myRank = index + 1;
    }

    const safeQuizzes = isTeacher
      ? quizzes
      : quizzes.map((quiz) => ({
          ...stripAnswers(quiz),
          hasSubmitted: quiz.results.some(
            (r) => String(r.studentId) === String(req.user.id),
          ),
        }));

    const classroomData = classroom.toObject();
    if (!isTeacher) {
      delete classroomData.requests;
      // Students see classmates' names/avatars only — never their emails.
      classroomData.students = (classroomData.students || []).map((student) => {
        const { email: _email, ...publicStudent } = student;
        return publicStudent;
      });
    }

    return res.json({
      ...classroomData,
      isMember: true,
      myRank,
      quizzes: safeQuizzes,
      posts,
    });
  } catch (err) {
    console.error("[getClassroomById]", err);
    return res.status(500).json({ message: "Could not load classroom" });
  }
};

export const requestToJoin = async (req, res) => {
  try {
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid classroom id" });
    }
    const { answers } = req.body || {};
    if (
      answers !== undefined &&
      (!Array.isArray(answers) ||
        answers.length > 20 ||
        answers.some((a) => typeof a !== "string" || a.length > 1000))
    ) {
      return res.status(400).json({ message: "Invalid answers" });
    }

    const classroom = await Classroom.findById(req.params.id).select(
      "students requests teacher admissionQuestions",
    );
    if (!classroom) return res.status(404).json({ message: "Classroom not found" });
    if (String(classroom.teacher) === String(req.user.id)) {
      return res.status(400).json({ message: "You already teach this classroom" });
    }
    if (
      classroom.students.some((id) => String(id) === String(req.user.id)) ||
      classroom.requests.some((r) => String(r.student) === String(req.user.id))
    ) {
      return res.status(400).json({ message: "Already a member or request pending" });
    }

    classroom.requests.push({
      student: req.user.id,
      answers: Array.isArray(answers) ? answers.map((a) => a.trim()) : [],
    });
    await classroom.save();
    const student = await User.findById(req.user.id).select("name");
    await notify({
      recipient: classroom.teacher,
      actor: req.user.id,
      type: "join_request",
      entity: "Classroom",
      entityId: classroom._id,
      message: `${student?.name || "A student"} asked to join ${classroom.name}`,
      url: `/classroom/${classroom._id}`,
    });
    return res.status(201).json({ message: "Join request sent" });
  } catch (err) {
    console.error("[requestToJoin]", err);
    return res.status(500).json({ message: "Could not send join request" });
  }
};

export const handleJoinRequest = async (req, res) => {
  try {
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid classroom id" });
    }
    const { studentId, action } = req.body || {};
    if (!isObjectId(studentId) || !["accept", "reject"].includes(action)) {
      return res.status(400).json({ message: "Invalid request" });
    }

    const classroom = await Classroom.findById(req.params.id);
    if (!classroom || String(classroom.teacher) !== String(req.user.id)) {
      return res.status(403).json({ message: "Unauthorized" });
    }
    if (!classroom.requests.some((r) => String(r.student) === String(studentId))) {
      return res.status(404).json({ message: "Join request not found" });
    }

    classroom.requests = classroom.requests.filter(
      (r) => String(r.student) !== String(studentId),
    );
    if (action === "accept" && !classroom.students.some((id) => String(id) === String(studentId))) {
      classroom.students.push(studentId);
    }

    await classroom.save();
    await notify({
      recipient: studentId,
      actor: req.user.id,
      type: "system",
      entity: "Classroom",
      entityId: classroom._id,
      message:
        action === "accept"
          ? `You were accepted into ${classroom.name}`
          : `Your request to join ${classroom.name} was declined`,
      url: `/classroom/${classroom._id}`,
    });
    return res.json({ message: `Student request ${action}ed` });
  } catch (err) {
    console.error("[handleJoinRequest]", err);
    return res.status(500).json({ message: "Could not handle join request" });
  }
};

export const getAvailableClassrooms = async (req, res) => {
  try {
    const classrooms = await Classroom.find()
      .select("name description teacher students requests admissionQuestions")
      .populate("teacher", "name profilePicture")
      .sort({ createdAt: -1 });

    const payload = classrooms.map((cls) => {
      const obj = cls.toObject();
      return {
        ...obj,
        students: undefined,
        requests: undefined,
        isMember: cls.students.some((id) => String(id) === String(req.user.id)),
        hasRequested: cls.requests.some(
          (r) => String(r.student) === String(req.user.id),
        ),
      };
    });
    return res.json(payload);
  } catch (err) {
    console.error("[getAvailableClassrooms]", err);
    return res.status(500).json({ message: "Could not load classrooms" });
  }
};

export const getClassroomRankings = async (req, res) => {
  try {
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid classroom id" });
    }
    const classroom = await Classroom.findById(req.params.id).select(
      "teacher students",
    );
    if (!classroom) return res.status(404).json({ message: "Classroom not found" });

    const isMember =
      String(classroom.teacher) === String(req.user.id) ||
      classroom.students.some((id) => String(id) === String(req.user.id));
    if (!isMember) {
      return res.status(403).json({ message: "You are not a member of this classroom" });
    }

    const quizzes = await Quiz.find({ classroomId: req.params.id }).select("_id");
    if (!quizzes.length) return res.json([]);

    const submissions = await Submission.find({
      quiz: { $in: quizzes.map((q) => q._id) },
    })
      .populate("student", "name profilePicture")
      .sort({ score: -1 });

    const studentMap = new Map();
    submissions.forEach((sub) => {
      if (!sub.student) return;
      const id = String(sub.student._id);
      if (!studentMap.has(id)) {
        studentMap.set(id, {
          name: sub.student.name,
          profilePicture: sub.student.profilePicture,
          totalScore: sub.score,
          quizzesTaken: 1,
          avgScore: sub.score,
        });
      } else {
        const stats = studentMap.get(id);
        stats.totalScore += sub.score;
        stats.quizzesTaken += 1;
        stats.avgScore = stats.totalScore / stats.quizzesTaken;
      }
    });

    return res.json(
      [...studentMap.values()].sort((a, b) => b.totalScore - a.totalScore),
    );
  } catch (err) {
    console.error("[getClassroomRankings]", err);
    return res.status(500).json({ message: "Could not load rankings" });
  }
};
