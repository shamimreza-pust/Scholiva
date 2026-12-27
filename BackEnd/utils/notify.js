import Notification from "../models/Notification.js";
import User from "../models/User.js";

/** Create one notification, never notifying a user about their own action. */
export const notify = async ({
  recipient,
  actor,
  type = "system",
  entity = "System",
  entityId,
  message,
  url = "",
}) => {
  if (!recipient || !actor || String(recipient) === String(actor)) return null;
  try {
    return await Notification.create({
      recipient,
      actor,
      type,
      entity,
      entityId,
      message,
      url,
    });
  } catch (err) {
    console.error("[notify]", err.message);
    return null;
  }
};

/** Fan out a notification to a list of user ids (used for new posts). */
export const notifyMany = async ({ recipients, actor, type, entity, entityId, message, url }) => {
  const ids = [...new Set((recipients || []).map(String))].filter(
    (id) => id !== String(actor),
  );
  if (!ids.length) return;
  try {
    await Notification.insertMany(
      ids.slice(0, 500).map((recipient) => ({
        recipient,
        actor,
        type,
        entity,
        entityId,
        message,
        url,
      })),
    );
  } catch (err) {
    // Notifications are best-effort: a fan-out failure must never fail the
    // action that already succeeded (post/quiz created, etc.).
    console.error("[notifyMany]", err.message);
  }
};

/** Notify everyone who follows a user that they published something new. */
export const notifyFollowers = async (actorId, post) => {
  // Private posts must never be advertised to followers.
  if (!post || post.visibility === "private") return;
  const author = await User.findById(actorId).select("followers name");
  if (!author) return;
  await notifyMany({
    recipients: author.followers,
    actor: actorId,
    type: "post",
    entity: "Post",
    entityId: post._id,
    message: `${author.name} published a new post`,
    url: `/post/${post._id}`,
  });
};
