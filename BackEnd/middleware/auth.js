import jwt from "jsonwebtoken";

const getToken = (req) => {
  const custom = req.header("x-auth-token");
  if (custom) return custom;
  const bearer = req.header("authorization");
  return bearer?.startsWith("Bearer ") ? bearer.slice(7) : null;
};

export const auth = (req, res, next) => {
  const token = getToken(req);
  if (!token) {
    return res.status(401).json({ message: "No token, authorization denied" });
  }

  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch (err) {
    const message =
      err.name === "TokenExpiredError"
        ? "Session expired, please log in again"
        : "Token is not valid";
    return res.status(401).json({ message });
  }
};

export const checkRole = (roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) {
    return res.status(403).json({ message: "Access denied" });
  }
  next();
};
