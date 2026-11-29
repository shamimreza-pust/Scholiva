import { v2 as cloudinary } from "cloudinary";
import multer from "multer";
import Classroom from "../models/Classroom.js";
import Post from "../models/Post.js";
import Quiz from "../models/Quiz.js";
import Submission from "../models/Submission.js";
import User from "../models/User.js";
import { stripAnswers } from "../utils/access.js";
import { notify } from "../utils/notify.js";
import { escapeRegex, isObjectId } from "../utils/validation.js";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!file.mimetype.startsWith("image/")) {
      return cb(new Error("Only image files are allowed"));
    }
    cb(null, true);
  },
});

export const uploadMiddleware = upload.fields([
  { name: "profilePicture", maxCount: 1 },
  { name: "coverPicture", maxCount: 1 },
]);

/** Add public social stats to a user document without leaking private fields. */
const withSocialStats = async (user, viewerId) => {
  const obj = typeof user.toObject === "function" ? user.toObject() : { ...user };
  delete obj.password;
  delete obj.pendingConnections;
  delete obj.followers;
  delete obj.following;
  delete obj.bookmarks;
  return {
    ...obj,
    followersCount: (user.followers || []).length,
    followingCount: (user.following || []).length,
    connectionsCount: (user.connections || []).length,
    postsCount: await Post.countDocuments({ teacher: user._id }),
    isFollowing: (user.followers || []).some(
      (id) => String(id) === String(viewerId),
    ),
    isConnected: (user.connections || []).some(
      (id) => String(id) === String(viewerId),
    ),
    hasPendingConnection: (user.pendingConnections || []).some(
      (id) => String(id) === String(viewerId),
    ),
  };
};

const cleanText = (value, maxLength) =>
  typeof value === "string" && value.trim().length <= maxLength
    ? value.trim()
    : null;

export const updateProfile = async (req, res) => {
  try {
    const current = await User.findById(req.user.id);
    if (!current) return res.status(404).json({ message: "User not found" });

    const { name, bio, education, location, twitter, linkedin, github } = req.body || {};
    const updateData = {};

    if (name !== undefined) {
      const value = cleanText(name, 100);
      if (!value) return res.status(400).json({ message: "Invalid name" });
      updateData.name = value;
    }
    if (bio !== undefined) {
      const value = cleanText(bio, 500);
      if (value === null) return res.status(400).json({ message: "Invalid bio" });
      updateData.bio = value;
    }
    if (education !== undefined) {
      const value = cleanText(education, 200);
      if (value === null) return res.status(400).json({ message: "Invalid education" });
      updateData.education = value;
    }
    if (location !== undefined) {
      const value = cleanText(location, 100);
      if (value === null) return res.status(400).json({ message: "Invalid location" });
      updateData.location = value;
    }

    updateData.socialLinks = {
      twitter:
        twitter !== undefined
          ? cleanText(twitter, 500) || ""
          : current.socialLinks?.twitter || "",
      linkedin:
        linkedin !== undefined
          ? cleanText(linkedin, 500) || ""
          : current.socialLinks?.linkedin || "",
      github:
        github !== undefined
          ? cleanText(github, 500) || ""
          : current.socialLinks?.github || "",
    };

    const files = req.files || {};
    if (files.profilePicture?.[0] || files.coverPicture?.[0]) {
      const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } =
        process.env;
      if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
        return res
          .status(503)
          .json({ message: "Image uploads are not configured" });
      }
      for (const field of ["profilePicture", "coverPicture"]) {
        const file = files[field]?.[0];
        if (!file) continue;
        const dataURI = `data:${file.mimetype};base64,${file.buffer.toString("base64")}`;
        const result = await cloudinary.uploader.upload(dataURI, {
          folder: "scholiva_profiles",
          resource_type: "image",
        });
        updateData[field] = result.secure_url;
      }
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.user.id,
      { $set: updateData },
      { new: true, runValidators: true },
    ).select("-password");

    return res.json(updatedUser);
  } catch (err) {
    console.error("[updateProfile]", err);
    return res.status(500).json({ message: "Could not update profile" });
  }
};

export const getTeachers = async (_req, res) => {
  try {
    const teachers = await User.find({ role: "teacher" }).select("-password");
    return res.json(teachers);
  } catch (err) {
    console.error("[getTeachers]", err);
    return res.status(500).json({ message: "Could not load teachers" });
  }
};

export const getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("-password");
    if (!user) return res.status(404).json({ message: "User not found" });
    return res.json(await withSocialStats(user, req.user.id));
  } catch (err) {
    console.error("[getProfile]", err);
    return res.status(500).json({ message: "Could not load profile" });
  }
};

export const getUserById = async (req, res) => {
  try {
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid user id" });
    }
    const user = await User.findById(req.params.id).select("-password");
    if (!user) return res.status(404).json({ message: "User not found" });
    return res.json(await withSocialStats(user, req.user.id));
  } catch (err) {
    console.error("[getUserById]", err);
    return res.status(500).json({ message: "Could not load user" });
  }
};

export const requestConnection = async (req, res) => {
  try {
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid teacher id" });
    }
    if (String(req.params.id) === String(req.user.id)) {
      return res.status(400).json({ message: "You cannot connect with yourself" });
    }

    const teacher = await User.findById(req.params.id);
    if (!teacher || teacher.role !== "teacher") {
      return res.status(404).json({ message: "Teacher not found" });
    }
    if (
      teacher.pendingConnections.some((id) => String(id) === String(req.user.id)) ||
      teacher.connections.some((id) => String(id) === String(req.user.id))
    ) {
      return res.status(400).json({ message: "Already requested or connected" });
    }

    teacher.pendingConnections.push(req.user.id);
    await teacher.save();
    const actor = await User.findById(req.user.id).select("name");
    await notify({
      recipient: teacher._id,
      actor: req.user.id,
      type: "connection_request",
      entity: "User",
      entityId: req.user.id,
      message: `${actor?.name || "Someone"} sent you a connection request`,
      url: "/requests",
    });
    return res.json({ message: "Connection request sent" });
  } catch (err) {
    console.error("[requestConnection]", err);
    return res.status(500).json({ message: "Could not send request" });
  }
};

export const handleConnectionRequest = async (req, res) => {
  try {
    const { studentId, action } = req.body || {};
    if (!isObjectId(studentId) || !["approve", "reject"].includes(action)) {
      return res.status(400).json({ message: "Invalid request" });
    }

    const teacher = await User.findById(req.user.id);
    if (!teacher.pendingConnections.some((id) => String(id) === String(studentId))) {
      return res.status(404).json({ message: "Pending request not found" });
    }

    teacher.pendingConnections = teacher.pendingConnections.filter(
      (id) => String(id) !== String(studentId),
    );
    if (action === "approve") {
      if (!teacher.connections.some((id) => String(id) === String(studentId))) {
        teacher.connections.push(studentId);
        await User.findByIdAndUpdate(studentId, {
          $addToSet: { connections: req.user.id },
        });
      }
    }

    await teacher.save();
    await notify({
      recipient: studentId,
      actor: req.user.id,
      type: action === "approve" ? "connection_accepted" : "system",
      entity: "User",
      entityId: req.user.id,
      message:
        action === "approve"
          ? `${teacher.name} accepted your connection request`
          : `${teacher.name} declined your connection request`,
      url: `/user/${req.user.id}`,
    });
    return res.json({ message: `Connection ${action === "approve" ? "approved" : "rejected"}` });
  } catch (err) {
    console.error("[handleConnectionRequest]", err);
    return res.status(500).json({ message: "Could not handle request" });
  }
};

export const getStudentLearningStats = async (req, res) => {
  try {
    const classrooms = await Classroom.find({ students: req.user.id })
      .select("name teacher students")
      .populate("teacher", "name profilePicture");

    const submissions = await Submission.find({ student: req.user.id })
      .populate("quiz", "title questions duration")
      .sort({ createdAt: -1 });

    // Populated quizzes carry answer keys; students must not receive them.
    const safeSubmissions = submissions.map((sub) => {
      const obj = sub.toObject();
      return { ...obj, quiz: sub.quiz ? stripAnswers(sub.quiz) : null };
    });

    let mcqCount = 0;
    let totalScore = 0;
    let shortCount = 0;
    safeSubmissions.forEach((sub) => {
      const types = (sub.quiz?.questions || []).map((q) => q.type);
      if (types.includes("mcq")) {
        mcqCount += 1;
        totalScore += sub.score;
      }
      if (types.includes("short")) shortCount += 1;
    });

    // One query for all classroom quizzes instead of one per classroom.
    const quizzes = await Quiz.find({
      classroomId: { $in: classrooms.map((c) => c._id) },
    }).select("_id classroomId");

    const quizToClassroom = new Map(
      quizzes.map((q) => [String(q._id), String(q.classroomId)]),
    );
    const allSubmissions = await Submission.find({
      quiz: { $in: quizzes.map((q) => q._id) },
    }).select("student quiz score");

    const totalsByClassroom = new Map();
    const studentsByClassroom = new Map();
    allSubmissions.forEach((sub) => {
      const classroomId = quizToClassroom.get(String(sub.quiz));
      if (!classroomId) return;
      const studentId = String(sub.student);
      const key = `${classroomId}:${studentId}`;
      totalsByClassroom.set(key, (totalsByClassroom.get(key) || 0) + sub.score);
      if (!studentsByClassroom.has(classroomId)) studentsByClassroom.set(classroomId, new Set());
      studentsByClassroom.get(classroomId).add(studentId);
    });

    const classroomStats = classrooms.map((cls) => {
      const classroomId = String(cls._id);
      const students = studentsByClassroom.get(classroomId) || new Set();
      const ranked = [...students]
        .map((id) => ({ id, score: totalsByClassroom.get(`${classroomId}:${id}`) || 0 }))
        .sort((a, b) => b.score - a.score);
      const rankIndex = ranked.findIndex((s) => s.id === String(req.user.id));

      return {
        _id: cls._id,
        name: cls.name,
        teacher: cls.teacher,
        rank: rankIndex >= 0 ? rankIndex + 1 : "N/A",
        totalStudents: cls.students.length,
        myScore: totalsByClassroom.get(`${classroomId}:${req.user.id}`) || 0,
      };
    });

    return res.json({
      classrooms: classroomStats,
      submissions: safeSubmissions,
      mcqStats: {
        count: mcqCount,
        avgScore: mcqCount > 0 ? totalScore / mcqCount : 0,
      },
      shortStats: { count: shortCount },
      overall: {
        total: safeSubmissions.length,
        avgScore: mcqCount > 0 ? totalScore / mcqCount : 0,
      },
    });
  } catch (err) {
    console.error("[getStudentLearningStats]", err);
    return res.status(500).json({ message: "Could not load learning stats" });
  }
};

export const searchUsers = async (req, res) => {
  try {
    const { query, role } = req.query || {};
    const viewer = await User.findById(req.user.id).select("role");
    if (!viewer) return res.status(401).json({ message: "User not found" });

    // Privacy rule: students can only discover teachers.
    const roleFilter = viewer.role === "student" ? "teacher" : role;
    if (roleFilter && !["student", "teacher"].includes(roleFilter)) {
      return res.status(400).json({ message: "Invalid role filter" });
    }

    const filter = { _id: { $ne: req.user.id } };
    if (query !== undefined && query !== "") {
      if (typeof query !== "string" || query.length > 100) {
        return res.status(400).json({ message: "Invalid search query" });
      }
      const pattern = escapeRegex(query.trim());
      filter.$or = [
        { name: { $regex: pattern, $options: "i" } },
        { email: { $regex: pattern, $options: "i" } },
      ];
    }
    if (roleFilter) filter.role = roleFilter;

    const users = await User.find(filter)
      .select("name email role profilePicture education bio")
      .limit(20);
    return res.json(users);
  } catch (err) {
    console.error("[searchUsers]", err);
    return res.status(500).json({ message: "Could not search users" });
  }
};
