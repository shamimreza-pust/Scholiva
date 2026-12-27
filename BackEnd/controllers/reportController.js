import Message from "../models/Message.js";
import Post from "../models/Post.js";
import Quiz from "../models/Quiz.js";
import Report from "../models/Report.js";
import User from "../models/User.js";
import { isObjectId } from "../utils/validation.js";

const TARGET_MODELS = { user: User, post: Post, quiz: Quiz, message: Message };
const REASONS = ["spam", "harassment", "hate", "inappropriate", "impersonation", "other"];

/** Flag a user, post, quiz or message for moderation review. */
export const createReport = async (req, res) => {
  try {
    const { targetType, targetId, reason } = req.body || {};
    const details =
      typeof req.body?.details === "string" ? req.body.details.trim() : "";

    if (!Object.hasOwn(TARGET_MODELS, targetType || "")) {
      return res.status(400).json({ message: "Invalid report target" });
    }
    if (!isObjectId(targetId)) {
      return res.status(400).json({ message: "Invalid report target id" });
    }
    if (String(targetId) === String(req.user.id) && targetType === "user") {
      return res.status(400).json({ message: "You cannot report yourself" });
    }
    if (!REASONS.includes(reason)) {
      return res.status(400).json({ message: "Please choose a valid reason" });
    }

    const exists = await TARGET_MODELS[targetType].exists({ _id: targetId });
    if (!exists) {
      return res.status(404).json({ message: "The reported content no longer exists" });
    }

    try {
      await Report.create({
        reporter: req.user.id,
        targetType,
        targetId,
        reason,
        details: details.slice(0, 1000),
      });
    } catch (err) {
      if (err.code === 11000) {
        return res.status(409).json({ message: "You have already reported this" });
      }
      throw err;
    }

    return res.status(201).json({ message: "Report submitted. Our team will review it." });
  } catch (err) {
    console.error("[createReport]", err);
    return res.status(500).json({ message: "Could not submit report" });
  }
};
