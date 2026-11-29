import Classroom from "../models/Classroom.js";
import Post from "../models/Post.js";
import User from "../models/User.js";
import { isObjectId, parsePagination } from "../utils/validation.js";

/** Build one feed query that works for both roles (plus the user's own posts). */
const buildFeedQuery = async (user) => {
  const classroomField = user.role === "teacher" ? "teacher" : "students";
  const classrooms = await Classroom.find({ [classroomField]: user.id }).select("_id");
  return {
    $or: [
      { teacher: user.id },
      { visibility: "public" },
      { visibility: "protected", teacher: { $in: user.connections || [] } },
      { visibility: "private", classroomId: { $in: classrooms.map((c) => c._id) } },
    ],
  };
};

const canAccessPost = async (post, user) => {
  if (String(post.teacher) === String(user.id)) return true;
  if (!post.visibility || post.visibility === "public") return true;

  if (post.visibility === "protected") {
    const dbUser = await User.findById(user.id).select("connections");
    return Boolean(
      dbUser &&
        dbUser.connections.some((id) => String(id) === String(post.teacher)),
    );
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

export const createPost = async (req, res) => {
  try {
    if (req.user.role !== "teacher") {
      return res.status(403).json({ message: "Only teachers can create posts" });
    }
    const { title, content, visibility, classroomId } = req.body || {};
    if (typeof title !== "string" || !title.trim() || title.length > 200) {
      return res.status(400).json({ message: "A valid title is required" });
    }
    if (typeof content !== "string" || !content.trim() || content.length > 10000) {
      return res.status(400).json({ message: "A valid content body is required" });
    }
    const access = visibility || "public";
    if (!["public", "protected", "private"].includes(access)) {
      return res.status(400).json({ message: "Invalid visibility" });
    }
    if (access === "private") {
      if (!isObjectId(classroomId)) {
        return res.status(400).json({ message: "A classroom is required for private posts" });
      }
      const classroom = await Classroom.findById(classroomId);
      if (!classroom || String(classroom.teacher) !== String(req.user.id)) {
        return res.status(403).json({ message: "Classroom not found or not owned by you" });
      }
    }

    const post = await Post.create({
      title: title.trim(),
      content: content.trim(),
      visibility: access,
      classroomId: access === "private" ? classroomId : null,
      teacher: req.user.id,
    });
    return res.status(201).json(post);
  } catch (err) {
    console.error("[createPost]", err);
    return res.status(500).json({ message: "Could not create post" });
  }
};

export const getPosts = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("connections role");
    if (!user) return res.status(401).json({ message: "User not found" });

    const { page, limit, skip } = parsePagination(req.query, 10, 50);
    const query = await buildFeedQuery(user);

    const [totalPosts, posts] = await Promise.all([
      Post.countDocuments(query),
      Post.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate("teacher", "name role profilePicture")
        .populate("classroomId", "name")
        .populate({ path: "parentPost", populate: { path: "teacher", select: "name" } })
        .populate("comments.user", "name profilePicture"),
    ]);

    return res.json({
      posts,
      currentPage: page,
      totalPages: Math.ceil(totalPosts / limit),
      hasMore: skip + posts.length < totalPosts,
    });
  } catch (err) {
    console.error("[getPosts]", err);
    return res.status(500).json({ message: "Could not load posts" });
  }
};

export const sharePost = async (req, res) => {
  try {
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid post id" });
    }
    const originalPost = await Post.findById(req.params.id);
    if (!originalPost) return res.status(404).json({ message: "Post not found" });
    if (!(await canAccessPost(originalPost, req.user))) {
      return res.status(403).json({ message: "You cannot share this post" });
    }

    const alreadyShared = await Post.findOne({
      parentPost: originalPost._id,
      teacher: req.user.id,
      isShared: true,
    });
    if (alreadyShared) {
      return res.status(400).json({ message: "You already shared this post" });
    }

    if (!originalPost.shares.some((id) => String(id) === String(req.user.id))) {
      originalPost.shares.push(req.user.id);
      await originalPost.save();
    }

    const repost = await Post.create({
      title: originalPost.title,
      content: originalPost.content,
      teacher: req.user.id,
      visibility: originalPost.visibility || "public",
      classroomId: originalPost.classroomId,
      isShared: true,
      parentPost: originalPost._id,
    });

    return res.status(201).json({ shares: originalPost.shares.length, repost });
  } catch (err) {
    console.error("[sharePost]", err);
    return res.status(500).json({ message: "Could not share post" });
  }
};

export const interactWithPost = async (req, res) => {
  try {
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid post id" });
    }
    const { type } = req.body || {};
    if (!["like", "dislike"].includes(type)) {
      return res.status(400).json({ message: "Invalid interaction type" });
    }
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ message: "Post not found" });

    post.likes = post.likes.filter((id) => String(id) !== String(req.user.id));
    post.dislikes = post.dislikes.filter((id) => String(id) !== String(req.user.id));
    post[type === "like" ? "likes" : "dislikes"].push(req.user.id);
    await post.save();

    return res.json(post);
  } catch (err) {
    console.error("[interactWithPost]", err);
    return res.status(500).json({ message: "Could not update post" });
  }
};

export const addComment = async (req, res) => {
  try {
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid post id" });
    }
    const { content } = req.body || {};
    if (typeof content !== "string" || !content.trim() || content.length > 1000) {
      return res.status(400).json({ message: "A comment (max 1000 chars) is required" });
    }
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ message: "Post not found" });

    post.comments.push({ user: req.user.id, content: content.trim() });
    await post.save();

    const updatedPost = await Post.findById(req.params.id).populate(
      "comments.user",
      "name profilePicture",
    );
    return res.status(201).json(updatedPost);
  } catch (err) {
    console.error("[addComment]", err);
    return res.status(500).json({ message: "Could not add comment" });
  }
};

export const deleteComment = async (req, res) => {
  try {
    if (!isObjectId(req.params.id) || !isObjectId(req.params.commentId)) {
      return res.status(400).json({ message: "Invalid id" });
    }
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ message: "Post not found" });

    const comment = post.comments.id(req.params.commentId);
    if (!comment) return res.status(404).json({ message: "Comment not found" });
    if (
      String(comment.user) !== String(req.user.id) &&
      String(post.teacher) !== String(req.user.id)
    ) {
      return res.status(403).json({ message: "Unauthorized" });
    }

    comment.deleteOne();
    await post.save();
    return res.json({ message: "Comment deleted" });
  } catch (err) {
    console.error("[deleteComment]", err);
    return res.status(500).json({ message: "Could not delete comment" });
  }
};

export const deletePost = async (req, res) => {
  try {
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid post id" });
    }
    const post = await Post.findById(req.params.id);
    if (!post || String(post.teacher) !== String(req.user.id)) {
      return res.status(403).json({ message: "Unauthorized" });
    }
    await post.deleteOne();
    return res.json({ message: "Post deleted" });
  } catch (err) {
    console.error("[deletePost]", err);
    return res.status(500).json({ message: "Could not delete post" });
  }
};
