import Notification from "../models/Notification.js";
import Post from "../models/Post.js";
import User from "../models/User.js";
import {
  buildFeedQuery,
  canAccessPost,
  resolvePrivateClassroom,
} from "../utils/feed.js";
import { notify, notifyFollowers } from "../utils/notify.js";
import { isHttpUrl, isObjectId, parsePagination } from "../utils/validation.js";

const POPULATE = [
  { path: "teacher", select: "name role profilePicture" },
  { path: "classroomId", select: "name" },
  { path: "parentPost", populate: { path: "teacher", select: "name" } },
  { path: "comments.user", select: "name profilePicture" },
];

const parseHashtags = (content = "") =>
  [
    ...new Set(
      (String(content).match(/#[\p{L}\p{N}_]{1,30}/gu) || []).map((tag) =>
        tag.slice(1).toLowerCase(),
      ),
    ),
  ].slice(0, 10);

const parseMedia = (media) => {
  if (!Array.isArray(media)) return [];
  return media.filter((url) => isHttpUrl(url, 500)).slice(0, 4);
};

const postQuery = (query) =>
  Post.find(query)
    .sort({ createdAt: -1 })
    .populate(POPULATE);

/** Attach viewer-specific state to posts (bookmark flag). */
export const decoratePosts = async (userId, posts) => {
  const list = Array.isArray(posts) ? posts : [posts];
  const user = await User.findById(userId).select("bookmarks");
  const bookmarks = new Set((user?.bookmarks || []).map(String));
  return list.map((post) => ({
    ...post,
    bookmarked: bookmarks.has(String(post._id)),
  }));
};

export const createPost = async (req, res) => {
  try {
    const { title, content, visibility, classroomId, media } = req.body || {};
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
      const resolved = await resolvePrivateClassroom(classroomId, req.user.id);
      if (resolved.error) {
        return res.status(resolved.status).json({ message: resolved.error });
      }
    }

    const post = await Post.create({
      title: title.trim(),
      content: content.trim(),
      visibility: access,
      classroomId: access === "private" ? classroomId : null,
      teacher: req.user.id,
      hashtags: parseHashtags(content),
      media: parseMedia(media),
    });

    // Followers can only open public/protected posts — never advertise private ones.
    if (access !== "private") await notifyFollowers(req.user.id, post);
    return res.status(201).json(post);
  } catch (err) {
    console.error("[createPost]", err);
    return res.status(500).json({ message: "Could not create post" });
  }
};

export const getPosts = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("role");
    if (!user) return res.status(401).json({ message: "User not found" });

    const { page, limit, skip } = parsePagination(req.query, 10, 50);
    const view = ["all", "following", "bookmarks"].includes(req.query.view)
      ? req.query.view
      : "all";
    const query = await buildFeedQuery(req.user, {
      view,
      hashtag: req.query.hashtag,
      author: req.query.author,
    });

    const [totalPosts, posts] = await Promise.all([
      Post.countDocuments(query),
      postQuery(query).skip(skip).limit(limit).lean(),
    ]);

    return res.json({
      posts: await decoratePosts(req.user.id, posts),
      currentPage: page,
      totalPages: Math.ceil(totalPosts / limit),
      hasMore: skip + posts.length < totalPosts,
    });
  } catch (err) {
    console.error("[getPosts]", err);
    return res.status(500).json({ message: "Could not load posts" });
  }
};

export const getPostById = async (req, res) => {
  try {
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid post id" });
    }
    const post = await Post.findById(req.params.id).populate(POPULATE);
    if (!post) return res.status(404).json({ message: "Post not found" });
    if (!(await canAccessPost(post, req.user))) {
      return res.status(403).json({ message: "You cannot view this post" });
    }
    await Post.updateOne({ _id: post._id }, { $inc: { views: 1 } });
    post.views += 1;
    return res.json((await decoratePosts(req.user.id, post.toObject()))[0]);
  } catch (err) {
    console.error("[getPostById]", err);
    return res.status(500).json({ message: "Could not load post" });
  }
};

export const updatePost = async (req, res) => {
  try {
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid post id" });
    }
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ message: "Post not found" });
    if (String(post.teacher) !== String(req.user.id)) {
      return res.status(403).json({ message: "Only the author can edit this post" });
    }
    const { title, content, media, visibility, classroomId } = req.body || {};

    if (title !== undefined) {
      if (typeof title !== "string" || !title.trim() || title.trim().length > 200) {
        return res.status(400).json({ message: "Title must be 1–200 characters" });
      }
      post.title = title.trim();
    }
    if (content !== undefined) {
      if (
        typeof content !== "string" ||
        !content.trim() ||
        content.trim().length > 10000
      ) {
        return res.status(400).json({ message: "Content must be 1–10000 characters" });
      }
      post.content = content.trim();
      post.hashtags = parseHashtags(content);
    }
    if (media !== undefined) post.media = parseMedia(media);

    if (visibility !== undefined) {
      if (!["public", "protected", "private"].includes(visibility)) {
        return res.status(400).json({ message: "Invalid visibility" });
      }
      if (visibility === "private") {
        const resolved = await resolvePrivateClassroom(classroomId, req.user.id);
        if (resolved.error) {
          return res.status(resolved.status).json({ message: resolved.error });
        }
        post.visibility = "private";
        post.classroomId = resolved.classroomId;
      } else {
        post.visibility = visibility;
        post.classroomId = null;
      }
    }
    post.edited = true;
    await post.save();
    return res.json(post);
  } catch (err) {
    console.error("[updatePost]", err);
    return res.status(500).json({ message: "Could not update post" });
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
      hashtags: originalPost.hashtags,
      media: originalPost.media,
      isShared: true,
      parentPost: originalPost._id,
    });

    await notify({
      recipient: originalPost.teacher,
      actor: req.user.id,
      type: "share",
      entity: "Post",
      entityId: originalPost._id,
      message: "shared your post",
      url: `/post/${originalPost._id}`,
    });
    if (repost.visibility !== "private") await notifyFollowers(req.user.id, repost);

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
    if (!(await canAccessPost(post, req.user))) {
      return res.status(403).json({ message: "You cannot interact with this post" });
    }

    const alreadyActive = post[type === "like" ? "likes" : "dislikes"].some(
      (id) => String(id) === String(req.user.id),
    );
    post.likes = post.likes.filter((id) => String(id) !== String(req.user.id));
    post.dislikes = post.dislikes.filter((id) => String(id) !== String(req.user.id));
    if (!alreadyActive) {
      post[type === "like" ? "likes" : "dislikes"].push(req.user.id);
    }
    await post.save();

    if (!alreadyActive) {
      const actor = await User.findById(req.user.id).select("name");
      await notify({
        recipient: post.teacher,
        actor: req.user.id,
        type,
        entity: "Post",
        entityId: post._id,
        message: `${actor?.name || "Someone"} ${type === "like" ? "liked" : "disliked"} your post`,
        url: `/post/${post._id}`,
      });
    }

    return res.json(post);
  } catch (err) {
    console.error("[interactWithPost]", err);
    return res.status(500).json({ message: "Could not update post" });
  }
};

export const toggleBookmark = async (req, res) => {
  try {
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid post id" });
    }
    const post = await Post.findById(req.params.id).select("_id teacher visibility classroomId");
    if (!post) return res.status(404).json({ message: "Post not found" });
    if (!(await canAccessPost(post, req.user))) {
      return res.status(403).json({ message: "You cannot bookmark this post" });
    }
    const user = await User.findById(req.user.id);
    const bookmarked = user.bookmarks.some((id) => String(id) === String(post._id));
    if (bookmarked) {
      user.bookmarks = user.bookmarks.filter((id) => String(id) !== String(post._id));
    } else {
      user.bookmarks.push(post._id);
    }
    await user.save();
    return res.json({ bookmarked: !bookmarked, count: user.bookmarks.length });
  } catch (err) {
    console.error("[toggleBookmark]", err);
    return res.status(500).json({ message: "Could not update bookmarks" });
  }
};

export const getBookmarks = async (req, res) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, 10, 50);
    const query = await buildFeedQuery(req.user, { view: "bookmarks" });
    const [total, posts] = await Promise.all([
      Post.countDocuments(query),
      postQuery(query).skip(skip).limit(limit).lean(),
    ]);
    return res.json({
      posts: await decoratePosts(req.user.id, posts),
      currentPage: page,
      totalPages: Math.ceil(total / limit),
      hasMore: skip + posts.length < total,
    });
  } catch (err) {
    console.error("[getBookmarks]", err);
    return res.status(500).json({ message: "Could not load bookmarks" });
  }
};

export const getTrendingHashtags = async (_req, res) => {
  try {
    const query = await buildFeedQuery(_req.user);
    const tags = await Post.aggregate([
      { $match: query },
      { $unwind: "$hashtags" },
      { $group: { _id: "$hashtags", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 20 },
    ]);
    return res.json(tags.map((t) => ({ tag: t._id, count: t.count })));
  } catch (err) {
    console.error("[getTrendingHashtags]", err);
    return res.status(500).json({ message: "Could not load trending topics" });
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
    if (!(await canAccessPost(post, req.user))) {
      return res.status(403).json({ message: "You cannot comment on this post" });
    }

    post.comments.push({ user: req.user.id, content: content.trim() });
    await post.save();

    const actor = await User.findById(req.user.id).select("name");
    await notify({
      recipient: post.teacher,
      actor: req.user.id,
      type: "comment",
      entity: "Post",
      entityId: post._id,
      message: `${actor?.name || "Someone"} commented on your post`,
      url: `/post/${post._id}`,
    });

    const updatedPost = await Post.findById(req.params.id).populate("comments.user", "name profilePicture");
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
    if (!post) return res.status(404).json({ message: "Post not found" });
    if (String(post.teacher) !== String(req.user.id)) {
      return res.status(403).json({ message: "Unauthorized" });
    }

    // Remove the post, any reposts that point at it, and references to them.
    const reposts = await Post.find({ parentPost: post._id }).select("_id");
    const removedIds = [post._id, ...reposts.map((r) => r._id)];
    await Post.deleteMany({ _id: { $in: removedIds } });
    await User.updateMany(
      { bookmarks: { $in: removedIds } },
      { $pull: { bookmarks: { $in: removedIds } } },
    );
    await Notification.deleteMany({ entity: "Post", entityId: { $in: removedIds } });
    if (post.parentPost) {
      // Deleting a repost also withdraws the sharer's share mark on the original.
      await Post.updateOne(
        { _id: post.parentPost },
        { $pull: { shares: req.user.id } },
      );
    }
    return res.json({ message: "Post deleted" });
  } catch (err) {
    console.error("[deletePost]", err);
    return res.status(500).json({ message: "Could not delete post" });
  }
};
