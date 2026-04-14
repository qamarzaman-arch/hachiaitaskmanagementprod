const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");

const prisma = new PrismaClient();

const users = [
  { firstName: "Abdul Basit", lastName: "Shaikh", department: "RPA", email: "abdul.basit@hachiai.com", status: "Active" },
  { firstName: "Akhila", lastName: "Sana", department: "RPA", email: "akhila.sana@hachiai.com", status: "Active" },
  { firstName: "Amna", lastName: "Shaur", department: "RPA", email: "amna.shaur@hachiai.com", status: "Active" },
  { firstName: "Ashar", lastName: "Abdullah", department: "PE", email: "ashar.abdullah@hachiai.com", status: "Active" },
  { firstName: "Ashish", lastName: "Preetham", department: "RPA", email: "ashish.preetham@hachiai.com", status: "Active" },
  { firstName: "Asil", lastName: "Ahmed", department: "RPA", email: "asil.ahmed@hachiai.com", status: "Active" },
  { firstName: "Chaitanya", lastName: "Gorle", department: "", email: "chaitanya.gorle@hachiai.com", status: "Active" },
  { firstName: "Hassan", lastName: "Ali", department: "RPA", email: "hassan.ali@hachiai.com", status: "Active" },
  { firstName: "Hassnain", lastName: "Raza", department: "RPA", email: "hassnain.raza@hachiai.com", status: "Active" },
  { firstName: "Ibrahim", lastName: "Asif", department: "RPA", email: "ibrahim.asif@hachiai.com", status: "In Active" },
  { firstName: "Jayanthi", lastName: "Badveli", department: "RPA", email: "jayanthi.badveli@hachiai.com", status: "Active" },
  { firstName: "Lahari", lastName: "Penti", department: "RPA", email: "lahari.penti@hachiai.com", status: "Active" },
  { firstName: "Maaz", lastName: "Mahmood Fazal", department: "RPA", email: "maaz.fazal@hachiai.com", status: "In Active" },
  { firstName: "Madhu Sree", lastName: "Ummidi", department: "RPA", email: "madhu.ummidi@hachiai.com", status: "Active" },
  { firstName: "Mehreen", lastName: "Arif", department: "RPA", email: "mehreen.arif@hachiai.com", status: "Active" },
  { firstName: "Mohammad", lastName: "Mashood Khan", department: "RPA", email: "Mashood.Khan@hachiai.com", status: "Active" },
  { firstName: "Muhammad", lastName: "Uzair", department: "PE", email: "muhammad.uzair@hachiai.com", status: "Active" },
  { firstName: "Muhammad", lastName: "Abdullah", department: "PE", email: "muhammad.abdullah@hachiai.com", status: "Active" },
  { firstName: "Muhammad Shaheryar", lastName: "Hussain", department: "RPA", email: "shaheryar.hussain@hachiai.com", status: "Active" },
  { firstName: "Muneeb", lastName: "Shahid", department: "BA", email: "muneeb.shahid@hachiai.com", status: "Active" },
  { firstName: "Muzamil", lastName: "Hussain", department: "PE", email: "muzamil.hussain@hachiai.com", status: "Active" },
  { firstName: "Nehal", lastName: "Ijaz", department: "BA", email: "nehal.ijaz@hachiai.com", status: "In Active" },
  { firstName: "Omar", lastName: "Hassan", department: "BA", email: "omar.hassan@hachiai.com", status: "In Active" },
  { firstName: "Pooja", lastName: "Sri Kankanampati", department: "RPA", email: "pooja.sri@hachiai.com", status: "Active" },
  { firstName: "Qamar", lastName: "Zaman", department: "RPA", email: "qamar.zaman@hachiai.com", status: "Active" },
  { firstName: "Saundarya", lastName: "Jain", department: "BA", email: "saundarya.jain@hachiai.com", status: "In Active" },
  { firstName: "Shaik", lastName: "Neloufar", department: "RPA", email: "shaik.neloufar@hachiai.com", status: "Active" },
  { firstName: "Sai", lastName: "Sainatha Chittajallu", department: "RPA", email: "sri.sainatha@hachiai.com", status: "Active" },
  { firstName: "Yumna", lastName: "Masood", department: "PE", email: "yumna.masood@hachiai.com", status: "Active" },
  { firstName: "Deepa", lastName: "kasula", department: "RPA", email: "manideepa.kasula@hachiai.com", status: "In Active" },
  { firstName: "Akshith", lastName: "chenreddi", department: "RPA", email: "akshay.chenreddi@hachiai.com", status: "Active" },
];

async function addUsers() {
  console.log("Starting user import...");
  const defaultPassword = await bcrypt.hash("Hachi123!", 10);

  let added = 0;
  let updated = 0;

  for (const u of users) {
    const email = u.email.trim().toLowerCase();
    const name = `${u.firstName.trim()} ${u.lastName.trim()}`;
    const isActive = u.status === "Active";
    const department = u.department || null;

    const existingUser = await prisma.user.findUnique({ where: { email } });

    if (existingUser) {
      await prisma.user.update({
        where: { email },
        data: {
          name,
          department,
          isActive,
        },
      });
      updated++;
      console.log(`Updated: ${email}`);
    } else {
      await prisma.user.create({
        data: {
          name,
          email,
          password: defaultPassword,
          role: "team_member",
          department,
          isActive,
        },
      });
      added++;
      console.log(`Added: ${email}`);
    }
  }

  console.log(`\nImport complete!`);
  console.log(`Added: ${added} users`);
  console.log(`Updated: ${updated} users`);
  console.log(`Default password for new users: Hachi123!`);
}

addUsers()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
