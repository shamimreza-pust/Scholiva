import Conversation, { conversationKey } from "../models/Conversation.js";
import Message from "../models/Message.js";
import User from "../models/User.js";
import { notify } from "../utils/notify.js";
import { isObjectId, parsePagination } from "../utils/validation.js";

const findConversation = async (id, userId) => {
  if (!isObjectId(id)) return null;
  return Conversation.findOne({ _id: id, participants: userId });
};

const sendMessageTo = async (conversation, senderId, content, mediaUrl) => {
  const message = await Message.create({
    conversation: conversation._id,
    sender: senderId,
    content,
    mediaUrl,
    readBy: [senderId],
  });
  conversation.lastMessage = message._id;
  conversation.lastMessageAt = message.createdAt;
  await conversation.save();

  const recipient = conversation.participants.find(
    (id) => String(id) !== String(senderId),
  );
  const sender = await User.findById(senderId).select("name");
  if (recipient) {
    await notify({
      recipient,
      actor: senderId,
      type: "message",
      entity: "User",
      entityId: senderId,
      message: `${sender?.name || "Someone"} sent you a message`,
      url: `/messages/${conversation._id}`,
    });
  }
  return message;
};

export const getConversations = async (req, res) => {
  try {
    const conversations = await Conversation.find({ participants: req.user.id })
      .sort({ lastMessageAt: -1 })
      .populate("participants", "name role profilePicture")
      .populate("lastMessage", "content sender createdAt");

    const payload = await Promise.all(
      conversations.map(async (conv) => {
        const obj = conv.toObject();
        return {
          ...obj,
          other: conv.participants.find((p) => String(p._id) !== String(req.user.id)),
          unread: await Message.countDocuments({
            conversation: conv._id,
            sender: { $ne: req.user.id },
            readBy: { $ne: req.user.id },
          }),
        };
      }),
    );
    return res.json(payload);
  } catch (err) {
    console.error("[getConversations]", err);
    return res.status(500).json({ message: "Could not load conversations" });
  }
};

export const startConversation = async (req, res) => {
  try {
    const { participantId, content, mediaUrl } = req.body || {};
    if (!isObjectId(participantId)) {
      return res.status(400).json({ message: "Invalid participant" });
    }
    if (String(participantId) === String(req.user.id)) {
      return res.status(400).json({ message: "You cannot message yourself" });
    }
    const participant = await User.findById(participantId).select("_id");
    if (!participant) return res.status(404).json({ message: "User not found" });
    if (
      typeof content !== "string" ||
      !content.trim() ||
      content.length > 4000
    ) {
      return res.status(400).json({ message: "A message is required" });
    }

    const key = conversationKey(req.user.id, participantId);
    const conversation = await Conversation.findOneAndUpdate(
      { key },
      { $setOnInsert: { key, participants: [req.user.id, participantId] } },
      { new: true, upsert: true, setDefaultsOnInsert: true },
    );
    const message = await sendMessageTo(
      conversation,
      req.user.id,
      content.trim(),
      typeof mediaUrl === "string" ? mediaUrl.slice(0, 500) : "",
    );
    return res.status(201).json({ conversation, message });
  } catch (err) {
    console.error("[startConversation]", err);
    return res.status(500).json({ message: "Could not start conversation" });
  }
};

export const getMessages = async (req, res) => {
  try {
    const conversation = await findConversation(
      req.params.conversationId,
      req.user.id,
    );
    if (!conversation) {
      return res.status(404).json({ message: "Conversation not found" });
    }
    const { page, limit, skip } = parsePagination(req.query, 30, 100);
    const [total, docs] = await Promise.all([
      Message.countDocuments({ conversation: conversation._id }),
      Message.find({ conversation: conversation._id })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate("sender", "name role profilePicture")
        .lean(),
    ]);

    await Message.updateMany(
      {
        conversation: conversation._id,
        sender: { $ne: req.user.id },
        readBy: { $ne: req.user.id },
      },
      { $addToSet: { readBy: req.user.id } },
    );

    return res.json({
      messages: docs.reverse(),
      currentPage: page,
      hasMore: skip + docs.length < total,
    });
  } catch (err) {
    console.error("[getMessages]", err);
    return res.status(500).json({ message: "Could not load messages" });
  }
};

export const sendMessage = async (req, res) => {
  try {
    const conversation = await findConversation(
      req.params.conversationId,
      req.user.id,
    );
    if (!conversation) {
      return res.status(404).json({ message: "Conversation not found" });
    }
    const { content, mediaUrl } = req.body || {};
    if (typeof content !== "string" || !content.trim() || content.length > 4000) {
      return res.status(400).json({ message: "A message is required" });
    }
    const message = await sendMessageTo(
      conversation,
      req.user.id,
      content.trim(),
      typeof mediaUrl === "string" ? mediaUrl.slice(0, 500) : "",
    );
    return res.status(201).json(message);
  } catch (err) {
    console.error("[sendMessage]", err);
    return res.status(500).json({ message: "Could not send message" });
  }
};

export const deleteConversation = async (req, res) => {
  try {
    const conversation = await findConversation(
      req.params.conversationId,
      req.user.id,
    );
    if (!conversation) {
      return res.status(404).json({ message: "Conversation not found" });
    }
    await Message.deleteMany({ conversation: conversation._id });
    await conversation.deleteOne();
    return res.json({ message: "Conversation deleted" });
  } catch (err) {
    console.error("[deleteConversation]", err);
    return res.status(500).json({ message: "Could not delete conversation" });
  }
};
