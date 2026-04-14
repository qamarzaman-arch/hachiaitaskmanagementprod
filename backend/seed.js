require("dotenv").config();
const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");

const prisma = new PrismaClient();

const seed = async () => {
  try {
    await prisma.timeLog.deleteMany();
    await prisma.tag.deleteMany();
    await prisma.task.deleteMany();
    await prisma.supportLog.deleteMany();
    await prisma.project.deleteMany();
    await prisma.workload.deleteMany();
    try {
      await prisma.auditLog.deleteMany();
    } catch (error) {
      if (error?.code !== "P2021") throw error;
    }
    await prisma.user.deleteMany();

    console.log("Cleared all tables");

    const saltAdmin = await bcrypt.genSalt(12);
    const adminPassword = await bcrypt.hash("admin123", saltAdmin);

    await prisma.user.create({
      data: { name: "Team Lead Admin", email: "admin@hachiai.com", password: adminPassword, role: "manager" }
    });

    console.log("Seed complete!");
    console.log("Admin: admin@hachiai.com / admin123 (role: manager)");
  } catch (error) {
    console.error("Error seeding data:", error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
    process.exit(0);
  }
};

seed();
