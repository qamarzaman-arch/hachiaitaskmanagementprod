require("dotenv").config({ path: require("path").join(__dirname, "../.env") });
const mongoose = require("mongoose");
const User = require("../models/User");

async function seed() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log("✅ Connected to MongoDB");

  const existing = await User.findOne({ email: "admin@hachiai.com" });
  if (existing) {
    console.log("ℹ️  Admin user already exists. Skipping.");
  } else {
    await User.create({
      name: "Admin",
      email: "admin@hachiai.com",
      password: "admin123",
      role: "admin",
      isActive: true,
    });
    console.log("✅ Admin user created: admin@hachiai.com / admin123");
  }

  await mongoose.disconnect();
  process.exit(0);
}

seed().catch((err) => {
  console.error("❌ Seed failed:", err.message);
  process.exit(1);
});
