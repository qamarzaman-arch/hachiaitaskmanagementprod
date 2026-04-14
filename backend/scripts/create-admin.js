require("dotenv").config();
const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");

const prisma = new PrismaClient();

const run = async () => {
  try {
    const salt = await bcrypt.genSalt(12);
    const hashed = await bcrypt.hash("admin123", salt);

    const user = await prisma.user.upsert({
      where: { email: "admin@hachiai.com" },
      update: { role: "manager", password: hashed, isActive: true },
      create: {
        name: "Admin",
        email: "admin@hachiai.com",
        password: hashed,
        role: "manager",
        isActive: true,
      },
    });

    console.log("✅ Admin account ready:");
    console.log("   Email   : admin@hachiai.com");
    console.log("   Password: admin123");
    console.log("   Role    : manager");
    console.log("   ID      :", user.id);
  } catch (err) {
    console.error("❌ Failed:", err.message);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
};

run();
