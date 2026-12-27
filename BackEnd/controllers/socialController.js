import Post from "../models/Post.js";
import User from "../models/User.js";
import { decoratePosts } from "./postController.js";
import { buildFeedQuery } from "../utils/feed.js";
import { notify } from "../utils/notify.js";
import { escapeRegex, isObjectId, parsePagination } from "../utils/validation.js";

const CARD_FIELDS = "name role profilePicture bio education location";

export const toggleFollow = async (req, res) => {
  try {
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid user id" });
    }
    if (String(req.params.id) === String(req.user.id)) {
      return res.status(400).json({ message: "You cannot follow yourself" });
    }
    const [target, me] = await Promise.all([
      User.findById(req.params.id).select("_id blocked"),
      User.findById(req.user.id).select("_id name following blocked"),
    ]);
    if (!target || !me) return res.status(404).json({ message: "User not found" });
    if (
      (target.blocked || []).some((id) => String(id) === String(me._id)) ||
      (me.blocked || []).some((id) => String(id) === String(target._id))
    ) {
      return res.status(403).json({ message: "You cannot follow this user" });
    }

    const isFollowing = (me.following || []).some(
      (id) => String(id) === String(target._id),
    );
    // Atomic, idempotent $addToSet/$pull so concurrent requests cannot create
    // duplicate entries or diverge follower/following counts.
    if (isFollowing) {
      await Promise.all([
        User.updateOne({ _id: me._id }, { $pull: { following: target._id } }),
        User.updateOne({ _id: target._id }, { $pull: { followers: me._id } }),
      ]);
    } else {
      await Promise.all([
        User.updateOne({ _id: me._id }, { $addToSet: { following: target._id } }),
        User.updateOne({ _id: target._id }, { $addToSet: { followers: me._id } }),
      ]);
      await notify({
        recipient: target._id,
        actor: me._id,
        type: "follow",
        entity: "User",
        entityId: me._id,
        message: `${me.name} started following you`,
        url: `/user/${me._id}`,
      });
    }

    const [meDoc, targetDoc] = await Promise.all([
      User.findById(me._id).select("following"),
      User.findById(target._id).select("followers"),
    ]);
    return res.json({
      following: !isFollowing,
      followersCount: (targetDoc?.followers || []).length,
      followingCount: (meDoc?.following || []).length,
    });
  } catch (err) {
    console.error("[toggleFollow]", err);
    return res.status(500).json({ message: "Could not update follow" });
  }
};

const listPeople = async (req, res, field) => {
  try {
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid user id" });
    }
    const user = await User.findById(req.params.id).select(field);
    if (!user) return res.status(404).json({ message: "User not found" });
    const people = await User.find({ _id: { $in: user[field] } })
      .select(CARD_FIELDS)
      .limit(100);
    return res.json(people);
  } catch (err) {
    console.error(`[get${field}]`, err);
    return res.status(500).json({ message: "Could not load people" });
  }
};

export const getFollowers = (req, res) => listPeople(req, res, "followers");
export const getFollowing = (req, res) => listPeople(req, res, "following");

export const getSuggestions = async (req, res) => {
  try {
    const me = await User.findById(req.user.id).select("following role");
    if (!me) return res.status(401).json({ message: "User not found" });

    const filter = {
      _id: { $ne: me._id, $nin: me.following },
    };
    const query = typeof req.query.query === "string" ? req.query.query.trim() : "";
    if (query && query.length <= 100) {
      filter.name = { $regex: escapeRegex(query), $options: "i" };
    }
    // Students primarily discover teachers; teachers see a mixed directory.
    if (me.role === "student" && !query) filter.role = "teacher";

    const suggestions = await User.find(filter).select(CARD_FIELDS).limit(12);
    return res.json(suggestions);
  } catch (err) {
    console.error("[getSuggestions]", err);
    return res.status(500).json({ message: "Could not load suggestions" });
  }
};

export const getUserPosts = async (req, res) => {
  try {
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid user id" });
    }
    const { page, limit, skip } = parsePagination(req.query, 10, 50);
    const query = await buildFeedQuery(req.user, {
      view: "all",
      author: req.params.id,
    });
    const [total, posts] = await Promise.all([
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
      posts: await decoratePosts(req.user.id, posts),
      currentPage: page,
      totalPages: Math.ceil(total / limit),
      hasMore: skip + posts.length < total,
    });
  } catch (err) {
    console.error("[getUserPosts]", err);
    return res.status(500).json({ message: "Could not load posts" });
  }
};
