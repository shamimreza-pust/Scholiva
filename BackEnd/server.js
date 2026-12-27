import "dotenv/config";
import mongoose from "mongoose";
import app from "./app.js";

const PORT = process.env.PORT || 5000;
const { MONGO_URI, JWT_SECRET } = process.env;

if (!MONGO_URI) throw new Error("MONGO_URI is not configured");
if (!JWT_SECRET) throw new Error("JWT_SECRET is not configured");
if (JWT_SECRET.length < 32) {
  throw new Error(
    "JWT_SECRET must be at least 32 characters. Generate one with: node -e \"console.log(require('crypto').randomBytes(48).toString('hex'))\"",
  );
}

mongoose.set("strictQuery", true);

const connectDB = async () => {
  await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 10000 });
  console.log("MongoDB connected");
};

// On Vercel (serverless) the platform calls the exported app; `VERCEL` is set
// automatically. Everywhere else the process owns the HTTP listener.
if (process.env.VERCEL) {
  connectDB().catch((err) => {
    console.error("MongoDB connection error:", err.message);
  });
} else {
  connectDB()
    .then(() => {
      app.listen(PORT, () => console.log(`Scholiva API listening on port ${PORT}`));
    })
    .catch((err) => {
      console.error("MongoDB connection error:", err.message);
      process.exit(1);
    });
}

export default app;
