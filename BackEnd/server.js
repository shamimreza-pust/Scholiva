import "dotenv/config";
import mongoose from "mongoose";
import app from "./app.js";

const PORT = process.env.PORT || 5000;
const { MONGO_URI, JWT_SECRET, NODE_ENV } = process.env;

if (!MONGO_URI) throw new Error("MONGO_URI is not configured");
if (!JWT_SECRET) throw new Error("JWT_SECRET is not configured");

mongoose.set("strictQuery", true);

mongoose
  .connect(MONGO_URI, { serverSelectionTimeoutMS: 10000 })
  .then(() => console.log("MongoDB connected"))
  .catch((err) => {
    console.error("MongoDB connection error:", err.message);
    process.exitCode = 1;
  });

if (NODE_ENV !== "production") {
  app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
}

export default app;
