import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { isObjectId } from "../utils/validation.js";

const JWT_ISSUER = "scholiva";
const JWT_AUDIENCE = "scholiva-web";

const getToken = (req) => {
  const custom = req.header("x-auth-token");
  if (custom) return custom;
  const bearer = req.header("authorization");
  return bearer?.startsWith("Bearer ") ? bearer.slice(7) : null;
};

/**
 * Verifies the JWT, then reloads the account so deleted users lose access
 * immediately and role changes take effect without waiting for token expiry.
 */
export const auth = async (req, res, next) => {
  const token = getToken(req);
  if (!token) {
    return res.status(401).json({ message: "No token, authorization denied" });
  }

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ["HS256"],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    });
  } catch (err) {
    const message =
      err.name === "TokenExpiredError"
        ? "Session expired, please log in again"
        : "Token is not valid";
    return res.status(401).json({ message });
  }

  if (!isObjectId(payload?.id)) {
    return res.status(401).json({ message: "Token is not valid" });
  }

  try {
    const user = await User.findById(payload.id).select("_id role");
    if (!user) {
      return res
        .status(401)
        .json({ message: "Account no longer exists. Please log in again." });
    }
    req.user = { id: String(user._id), role: user.role };
    return next();
  } catch (err) {
    return next(err);
  }
};

export const checkRole = (roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) {
    return res.status(403).json({ message: "Access denied" });
  }
  next();
};
