import Classroom from "../models/Classroom.js";
import User from "../models/User.js";
import { isObjectId } from "./validation.js";

/** Connection + following ids, used for "protected" content and the Following feed. */
export const getSocialIds = async (user) => {
  const dbUser = await User.findById(user.id).select("connections following");
  if (!dbUser) return [];
  return [
    ...new Set(
      [...(dbUser.connections || []), ...(dbUser.following || [])].map(String),
    ),
  ];
};

export const buildFeedQuery = async (user, options = {}) => {
  const { view = "all", hashtag, author } = options;
  const dbUser = await User.findById(user.id).select(
    "connections following bookmarks role",
  );
  if (!dbUser) return { _id: { $in: [] } };

  const classroomField = dbUser.role === "teacher" ? "teacher" : "students";
  const classrooms = await Classroom.find({ [classroomField]: user.id }).select("_id");
  const socialIds = await getSocialIds(user);

  const access = {
    $or: [
      { teacher: user.id },
      { visibility: "public" },
      { visibility: "protected", teacher: { $in: socialIds } },
      { visibility: "private", classroomId: { $in: classrooms.map((c) => c._id) } },
    ],
  };

  const filters = [access];
  if (view === "following") {
    filters.push({ teacher: { $in: [...socialIds, String(user.id)] } });
  }
  if (view === "bookmarks") {
    filters.push({ _id: { $in: dbUser.bookmarks || [] } });
  }
  if (hashtag) {
    filters.push({ hashtags: String(hashtag).replace(/^#/, "").toLowerCase() });
  }
  if (author && isObjectId(author)) {
    filters.push({ teacher: author });
  }
  return { $and: filters };
};

export const canAccessPost = async (post, user) => {
  if (!post) return false;
  if (String(post.teacher) === String(user.id)) return true;
  if (!post.visibility || post.visibility === "public") return true;

  if (post.visibility === "protected") {
    const socialIds = await getSocialIds(user);
    return socialIds.includes(String(post.teacher));
  }
  if (post.visibility === "private") {
    if (!post.classroomId) return false;
    const classroom = await Classroom.findById(post.classroomId).select(
      "teacher students",
    );
    return Boolean(
      classroom &&
        (String(classroom.teacher) === String(user.id) ||
          classroom.students.some((id) => String(id) === String(user.id))),
    );
  }
  return false;
};
