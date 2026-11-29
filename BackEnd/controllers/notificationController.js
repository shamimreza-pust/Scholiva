import Notification from "../models/Notification.js";
import { isObjectId, parsePagination } from "../utils/validation.js";

const populate = [
  { path: "actor", select: "name role profilePicture" },
];

export const getNotifications = async (req, res) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, 20, 50);
    const filter = { recipient: req.user.id };
    if (req.query.unread === "true") filter.read = false;

    const [total, notifications] = await Promise.all([
      Notification.countDocuments(filter),
      Notification.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate(populate),
    ]);

    return res.json({
      notifications,
      currentPage: page,
      totalPages: Math.ceil(total / limit),
      hasMore: skip + notifications.length < total,
      unread: await Notification.countDocuments({
        recipient: req.user.id,
        read: false,
      }),
    });
  } catch (err) {
    console.error("[getNotifications]", err);
    return res.status(500).json({ message: "Could not load notifications" });
  }
};

export const getUnreadCount = async (req, res) => {
  try {
    const count = await Notification.countDocuments({
      recipient: req.user.id,
      read: false,
    });
    return res.json({ count });
  } catch (err) {
    console.error("[getUnreadCount]", err);
    return res.status(500).json({ message: "Could not load notifications" });
  }
};

export const markRead = async (req, res) => {
  try {
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid notification id" });
    }
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, recipient: req.user.id },
      { $set: { read: true, readAt: new Date() } },
      { new: true },
    );
    if (!notification) return res.status(404).json({ message: "Notification not found" });
    return res.json(notification);
  } catch (err) {
    console.error("[markRead]", err);
    return res.status(500).json({ message: "Could not update notification" });
  }
};

export const markAllRead = async (req, res) => {
  try {
    await Notification.updateMany(
      { recipient: req.user.id, read: false },
      { $set: { read: true, readAt: new Date() } },
    );
    return res.json({ message: "All notifications marked as read" });
  } catch (err) {
    console.error("[markAllRead]", err);
    return res.status(500).json({ message: "Could not update notifications" });
  }
};

export const deleteNotification = async (req, res) => {
  try {
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid notification id" });
    }
    await Notification.deleteOne({ _id: req.params.id, recipient: req.user.id });
    return res.json({ message: "Notification removed" });
  } catch (err) {
    console.error("[deleteNotification]", err);
    return res.status(500).json({ message: "Could not remove notification" });
  }
};
