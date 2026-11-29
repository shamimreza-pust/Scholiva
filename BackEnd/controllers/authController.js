import jwt from "jsonwebtoken";
import User from "../models/User.js";

const signToken = (user) =>
  jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: "1d",
  });

const publicUser = (user) => ({
  id: user._id,
  name: user.name,
  role: user.role,
  profilePicture: user.profilePicture,
});

const isValidEmail = (email) =>
  typeof email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

export const register = async (req, res) => {
  try {
    const { name, email, password, role, inviteCode } = req.body || {};

    if (role && !["student", "teacher"].includes(role)) {
      return res.status(400).json({ message: "Invalid role" });
    }
    if (role === "teacher") {
      const expected = process.env.TEACHER_INVITE_CODE;
      if (!expected || inviteCode !== expected) {
        return res
          .status(403)
          .json({ message: "A valid teacher invite code is required" });
      }
    }

    if (typeof name !== "string" || name.trim().length < 2) {
      return res.status(400).json({ message: "Name must be at least 2 characters" });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ message: "A valid email is required" });
    }
    if (typeof password !== "string" || password.length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters" });
    }

    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) return res.status(400).json({ message: "User already exists" });

    // Teacher role is only granted with a server-side invite code.
    const user = new User({
      name: name.trim(),
      email: email.toLowerCase(),
      password,
      role: role === "teacher" ? "teacher" : "student",
    });
    await user.save();

    return res.status(201).json({ token: signToken(user), user: publicUser(user) });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(400).json({ message: "User already exists" });
    }
    console.error("[register]", err);
    return res.status(500).json({ message: "Registration failed" });
  }
};

export const login = async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!isValidEmail(email) || typeof password !== "string" || !password) {
      return res.status(400).json({ message: "Invalid credentials" });
    }

    const user = await User.findOne({ email: email.toLowerCase() });
    const isMatch = user ? await user.comparePassword(password) : false;
    if (!isMatch) return res.status(400).json({ message: "Invalid credentials" });

    return res.json({ token: signToken(user), user: publicUser(user) });
  } catch (err) {
    console.error("[login]", err);
    return res.status(500).json({ message: "Login failed" });
  }
};
