const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");

const prisma = new PrismaClient();

const spaces = [
  "Nowports",
  "Sienna Living",
  "NZF",
  "Bempro",
  "Logistic Alliance",
  "RAB Design",
  "Dogwood Brands",
  "DBG USA",
  "Martek",
  "CIBC",
  "Haven Tree",
  "Domaine Bousquet",
  "Distrivalto Polo",
  "NZF_IDW2",
  "Levelwear",
  "Loom Craft",
  "BMO",
  "Telus Order Automation",
  "Times Square",
  "Apex of Gulf",
  "Mukita",
  "Diamond Developers",
  "Alkifah"
];

const uniqueSpaces = [...new Set(spaces)]; // Deduplicate

async function main() {
  console.log("Starting DB reset...");

  // Delete all records from schemas (respecting order to avoid foreign key issues where cascading is missing)
  await prisma.auditLog.deleteMany();
  await prisma.vendor.deleteMany();
  await prisma.workload.deleteMany();
  await prisma.supportLog.deleteMany();
  await prisma.timeLog.deleteMany();
  await prisma.tag.deleteMany();
  await prisma.task.deleteMany();
  await prisma.process.deleteMany();
  await prisma.project.deleteMany();
  await prisma.user.deleteMany();

  console.log("All existing data deleted.");

  // Create default admin user
  const hashedPassword = await bcrypt.hash("admin123", 10);
  const admin = await prisma.user.create({
    data: {
      name: "Admin User",
      email: "admin@hachi.com",
      password: hashedPassword,
      role: "manager",
    },
  });

  console.log(`Created default Admin User: ${admin.email} / admin123`);

  // Create Projects / Spaces
  console.log("Creating Spaces...");
  for (const spaceName of uniqueSpaces) {
    await prisma.project.create({
      data: {
        name: spaceName,
        clientName: spaceName, // Using the space name as client name as well since it's the client's name
        description: `Space for ${spaceName}`,
        createdById: admin.id,
      },
    });
  }

  console.log(`Created ${uniqueSpaces.length} Spaces successfully.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
