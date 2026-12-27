import { v2 as cloudinary } from "cloudinary";
import multer from "multer";
import Classroom from "../models/Classroom.js";
import Post from "../models/Post.js";
import Quiz from "../models/Quiz.js";
import Submission from "../models/Submission.js";
import User from "../models/User.js";
import { stripAnswers } from "../utils/access.js";
import { getPostAccessFilter } from "../utils/feed.js";
import { notify } from "../utils/notify.js";
import {
  PUBLIC_USER_FIELDS,
  escapeRegex,
  isObjectId,
  normalizeSocialLink,
} from "../utils/validation.js";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

/** Sniff magic bytes so a spoofed Content-Type cannot upload arbitrary files. */
const isRealImage = (buffer) => {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return false;
  const b = buffer;
  const jpeg = b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  const png =
    b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 &&
    b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a;
  const gif = b.subarray(0, 6).toString("ascii").match(/^GIF8[79]a$/);
  const webp =
    b.subarray(0, 4).toString("ascii") === "RIFF" &&
    b.subarray(8, 12).toString("ascii") === "WEBP";
  return Boolean(jpeg || png || gif || webp);
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_IMAGE_TYPES.has(file.mimetype)) {
      return cb(new Error("Only image files are allowed"));
    }
    cb(null, true);
  },
});

export const uploadMiddleware = upload.fields([
  { name: "profilePicture", maxCount: 1 },
  { name: "coverPicture", maxCount: 1 },
]);

/** Count only the author's posts the viewer is allowed to see. */
const countVisiblePosts = async (authorId, viewerId) => {
  const ctx = await getPostAccessFilter({ id: viewerId });
  if (!ctx) return 0;
  return Post.countDocuments({ $and: [{ teacher: authorId }, ctx.access] });
};

/**
 * Whitelisted public profile. Private fields (email, connections, follow
 * lists, bookmarks, pending requests) are never returned for other users;
 * the owner still receives their own email.
 */
const withSocialStats = async (user, viewerId) => {
  const plain = typeof user.toObject === "function" ? user.toObject() : { ...user };
  const isSelf = String(user._id) === String(viewerId);
  const viewer = await User.findById(viewerId).select("blocked");
  const profile = {
    _id: plain._id,
    name: plain.name,
    role: plain.role,
    profilePicture: plain.profilePicture || "",
    coverPicture: plain.coverPicture || "",
    bio: plain.bio || "",
    education: plain.education || "",
    location: plain.location || "",
    socialLinks: {
      twitter: plain.socialLinks?.twitter || "",
      linkedin: plain.socialLinks?.linkedin || "",
      github: plain.socialLinks?.github || "",
    },
    createdAt: plain.createdAt,
    followersCount: (user.followers || []).length,
    followingCount: (user.following || []).length,
    connectionsCount: (user.connections || []).length,
    postsCount: await countVisiblePosts(user._id, viewerId),
    isFollowing: (user.followers || []).some(
      (id) => String(id) === String(viewerId),
    ),
    isConnected: (user.connections || []).some(
      (id) => String(id) === String(viewerId),
    ),
    hasPendingConnection: (user.pendingConnections || []).some(
      (id) => String(id) === String(viewerId),
    ),
    isBlocked: (viewer?.blocked || []).some(
      (id) => String(id) === String(user._id),
    ),
  };
  if (isSelf) profile.email = plain.email;
  return profile;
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

    const socialLinks = {
      twitter: current.socialLinks?.twitter || "",
      linkedin: current.socialLinks?.linkedin || "",
      github: current.socialLinks?.github || "",
    };
    for (const [network, raw] of Object.entries({ twitter, linkedin, github })) {
      if (raw === undefined) continue;
      const { value, error } = normalizeSocialLink(raw, network);
      if (error) return res.status(400).json({ message: error });
      socialLinks[network] = value;
    }
    updateData.socialLinks = socialLinks;

    const files = req.files || {};
    const uploads = ["profilePicture", "coverPicture"]
      .map((field) => [field, files[field]?.[0]])
      .filter(([, file]) => file);
    for (const [, file] of uploads) {
      if (!isRealImage(file.buffer)) {
        return res.status(400).json({ message: "Only image files are allowed" });
      }
    }
    if (uploads.length) {
      const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } =
        process.env;
      if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
        return res
          .status(503)
          .json({ message: "Image uploads are not configured" });
      }
      for (const [field, file] of uploads) {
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
    // Only public directory fields — never emails or private arrays.
    const teachers = await User.find({ role: "teacher" })
      .select(PUBLIC_USER_FIELDS)
      .limit(200);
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
      (teacher.blocked || []).some((id) => String(id) === String(req.user.id))
    ) {
      return res.status(403).json({ message: "You cannot connect with this teacher" });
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

/** Block or unblock another user. Blocking also removes any follow links both ways. */
export const toggleBlock = async (req, res) => {
  try {
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid user id" });
    }
    if (String(req.params.id) === String(req.user.id)) {
      return res.status(400).json({ message: "You cannot block yourself" });
    }
    const target = await User.findById(req.params.id).select("_id");
    if (!target) return res.status(404).json({ message: "User not found" });

    const me = await User.findById(req.user.id).select("blocked");
    const isBlocked = (me?.blocked || []).some(
      (id) => String(id) === String(target._id),
    );
    if (isBlocked) {
      await User.updateOne({ _id: req.user.id }, { $pull: { blocked: target._id } });
    } else {
      await Promise.all([
        User.updateOne(
          { _id: req.user.id },
          {
            $addToSet: { blocked: target._id },
            $pull: { following: target._id, followers: target._id },
          },
        ),
        User.updateOne(
          { _id: target._id },
          { $pull: { followers: req.user.id, following: req.user.id } },
        ),
      ]);
    }
    return res.json({ blocked: !isBlocked });
  } catch (err) {
    console.error("[toggleBlock]", err);
    return res.status(500).json({ message: "Could not update block status" });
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

    // Emails are only exposed to teachers (who need them to identify students)
    // and email search is likewise teacher-only to prevent student enumeration.
    const canSeeEmail = viewer.role === "teacher";
    const filter = { _id: { $ne: req.user.id } };
    if (query !== undefined && query !== "") {
      if (typeof query !== "string" || query.length > 100) {
        return res.status(400).json({ message: "Invalid search query" });
      }
      const pattern = escapeRegex(query.trim());
      filter.$or = [{ name: { $regex: pattern, $options: "i" } }];
      if (canSeeEmail) {
        filter.$or.push({ email: { $regex: pattern, $options: "i" } });
      }
    }
    if (roleFilter) filter.role = roleFilter;

    const users = await User.find(filter)
      .select(`${PUBLIC_USER_FIELDS}${canSeeEmail ? " email" : ""}`)
      .limit(20);
    return res.json(users);
  } catch (err) {
    console.error("[searchUsers]", err);
    return res.status(500).json({ message: "Could not search users" });
  }
};
