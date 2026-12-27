import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";

const JWT_ISSUER = "scholiva";
const JWT_AUDIENCE = "scholiva-web";

const signToken = (user) =>
  jwt.sign({ id: String(user._id), role: user.role }, process.env.JWT_SECRET, {
    algorithm: "HS256",
    expiresIn: "1d",
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
  });

const publicUser = (user) => ({
  id: user._id,
  name: user.name,
  role: user.role,
  profilePicture: user.profilePicture,
});

const normalizeEmail = (email) =>
  typeof email === "string" ? email.trim().toLowerCase() : "";

const isValidEmail = (email) =>
  email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

/** Constant-time string comparison for shared secrets (prevents timing oracles). */
const safeEqual = (a, b) => {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const digestA = crypto.createHash("sha256").update(a).digest();
  const digestB = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(digestA, digestB);
};

/** 8–72 chars (bcrypt truncates past 72 bytes), at least one letter and one number. */
const PASSWORD_RULE = "Password must be 8–72 characters and include a letter and a number";
const isStrongPassword = (password) =>
  typeof password === "string" &&
  password.length >= 8 &&
  password.length <= 72 &&
  /[A-Za-z]/.test(password) &&
  /\d/.test(password);

// Computed lazily on the first login for a non-existent email, so unknown-account
// attempts still pay the bcrypt cost and cannot be distinguished by timing.
let dummyHash = null;
const getDummyHash = () => {
  if (!dummyHash) dummyHash = bcrypt.hashSync("timing-equaliser-not-a-real-password", 12);
  return dummyHash;
};

export const register = async (req, res) => {
  try {
    const { name, email, password, role, inviteCode } = req.body || {};

    if (role && !["student", "teacher"].includes(role)) {
      return res.status(400).json({ message: "Invalid role" });
    }
    if (role === "teacher") {
      const expected = process.env.TEACHER_INVITE_CODE;
      if (!expected || !safeEqual(inviteCode, expected)) {
        return res
          .status(403)
          .json({ message: "A valid teacher invite code is required" });
      }
    }

    if (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 100) {
      return res
        .status(400)
        .json({ message: "Name must be between 2 and 100 characters" });
    }
    const cleanEmail = normalizeEmail(email);
    if (!isValidEmail(cleanEmail)) {
      return res.status(400).json({ message: "A valid email is required" });
    }
    if (!isStrongPassword(password)) {
      return res.status(400).json({ message: PASSWORD_RULE });
    }

    const existing = await User.findOne({ email: cleanEmail }).select("_id");
    if (existing) {
      // Generic message avoids confirming which emails are registered.
      return res
        .status(400)
        .json({ message: "Could not create account. Try logging in instead." });
    }

    // Teacher role is only granted with a server-side invite code.
    const user = new User({
      name: name.trim(),
      email: cleanEmail,
      password,
      role: role === "teacher" ? "teacher" : "student",
    });
    await user.save();

    return res.status(201).json({ token: signToken(user), user: publicUser(user) });
  } catch (err) {
    if (err.code === 11000) {
      return res
        .status(400)
        .json({ message: "Could not create account. Try logging in instead." });
    }
    console.error("[register]", err);
    return res.status(500).json({ message: "Registration failed" });
  }
};

export const login = async (req, res) => {
  try {
    const { email, password } = req.body || {};
    const cleanEmail = normalizeEmail(email);
    if (!isValidEmail(cleanEmail) || typeof password !== "string" || !password) {
      return res.status(401).json({ message: "Invalid credentials" });
    }
    if (password.length > 200) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const user = await User.findOne({ email: cleanEmail });
    // Compare against a dummy hash when the account does not exist so both
    // paths take the same time (blocks email enumeration through timing).
    const isMatch = user
      ? await user.comparePassword(password)
      : await bcrypt.compare(password, getDummyHash());
    if (!user || !isMatch) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    return res.json({ token: signToken(user), user: publicUser(user) });
  } catch (err) {
    console.error("[login]", err);
    return res.status(500).json({ message: "Login failed" });
  }
};
