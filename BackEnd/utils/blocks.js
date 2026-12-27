import User from "../models/User.js";

/**
 * True when either user has blocked the other. Blocking is symmetric for
 * messaging/following so a blocked person cannot keep contacting the blocker.
 */
export const isBlockedBetween = async (a, b) => {
  if (!a || !b) return false;
  const aId = String(a);
  const bId = String(b);
  if (aId === bId) return false;
  const users = await User.find({ _id: { $in: [aId, bId] } }).select("blocked");
  return users.some((u) =>
    (u.blocked || []).some((id) => String(id) === (String(u._id) === aId ? bId : aId)),
  );
};
