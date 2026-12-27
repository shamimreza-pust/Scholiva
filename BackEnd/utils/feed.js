import Classroom from "../models/Classroom.js";
import User from "../models/User.js";
import { isObjectId } from "./validation.js";

/** Works for ObjectIds, id strings and populated documents alike. */
const idOf = (value) => (value && value._id ? String(value._id) : String(value));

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

/**
 * Visibility rule for posts: a viewer can see their own posts, public posts,
 * protected posts from people they follow/are connected to, and private posts
 * belonging to a classroom they teach or attend.
 */
export const getPostAccessFilter = async (user) => {
  const dbUser = await User.findById(user.id).select(
    "connections following bookmarks role",
  );
  if (!dbUser) return null;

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
  return { dbUser, socialIds, access };
};

export const buildFeedQuery = async (user, options = {}) => {
  const { view = "all", hashtag, author } = options;
  const ctx = await getPostAccessFilter(user);
  if (!ctx) return { _id: { $in: [] } };
  const { dbUser, socialIds, access } = ctx;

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
  const teacherId = idOf(post.teacher);
  if (teacherId === String(user.id)) return true;
  if (!post.visibility || post.visibility === "public") return true;

  if (post.visibility === "protected") {
    const socialIds = await getSocialIds(user);
    return socialIds.includes(teacherId);
  }
  if (post.visibility === "private") {
    if (!post.classroomId) return false;
    const classroom = await Classroom.findById(idOf(post.classroomId)).select(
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

/**
 * Resolve the classroom for a private post. The author must be the classroom
 * teacher or an enrolled student. Returns { classroomId } or { error, status }.
 */
export const resolvePrivateClassroom = async (classroomId, userId) => {
  if (!isObjectId(classroomId)) {
    return { status: 400, error: "A classroom is required for private posts" };
  }
  const classroom = await Classroom.findById(classroomId).select("teacher students");
  const isMember =
    classroom &&
    (String(classroom.teacher) === String(userId) ||
      classroom.students.some((id) => String(id) === String(userId)));
  if (!isMember) {
    return { status: 403, error: "You are not a member of this classroom" };
  }
  return { classroomId: classroom._id };
};
