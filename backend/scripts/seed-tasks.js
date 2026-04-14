const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

const TASK_TITLES = [
  "Review Onboarding Requirements",
  "Design Process Workflow",
  "Configure IDW Pipeline",
  "Client Requirements Gathering",
  "RPA Bot Deployment Prep",
  "Draft Technical Specification",
  "Set up LLM Prompts",
  "Perform UAT Session 1",
  "Post-Go Live Monitor",
  "Code Review Session",
  "Bug Squashing Phase",
  "Daily Standup Prep",
];

const TASK_TYPES = ["new_pe_work", "project_work", "manual_validation"];
const PRIORITIES = ["high", "medium", "low"];
const STATUSES = ["pending", "in_progress", "completed"];

const randomChoice = (arr) => arr[Math.floor(Math.random() * arr.length)];
const randomInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

async function seedTasks() {
  console.log("Starting task seeding...");
  
  const projects = await prisma.project.findMany();
  const users = await prisma.user.findMany();
  
  if (!projects.length || !users.length) {
    console.error("Missing projects or users. Cannot seed tasks.");
    return;
  }

  let tasksCreated = 0;

  for (const project of projects) {
    // Generate 3 to 6 tasks for each project
    const numTasks = randomInt(3, 6);

    for (let i = 0; i < numTasks; i++) {
      const creator = randomChoice(users);
      const assignee = randomChoice(users);
      
      const createdDate = new Date();
      createdDate.setDate(createdDate.getDate() - randomInt(0, 10));

      const dueDate = new Date();
      dueDate.setDate(dueDate.getDate() + randomInt(-5, 10)); // Some in the past, some in the future
      
      const actualDueDate = new Date(dueDate);
      
      // Randomly change dueDate so we have dueDateChangeCount > 0
      const hasDateChange = Math.random() > 0.7; // 30% chance
      let dueDateChangeCount = 0;
      if (hasDateChange) {
        dueDate.setDate(dueDate.getDate() + randomInt(1, 4));
        dueDateChangeCount = 1;
      }
      
      const hasSpillOver = dueDate < new Date() && Math.random() > 0.5;

      await prisma.task.create({
        data: {
          title: `${randomChoice(TASK_TITLES)} - Phase ${i + 1}`,
          description: `This is an auto-generated dummy task for ${project.name}.`,
          taskType: randomChoice(TASK_TYPES),
          priority: randomChoice(PRIORITIES),
          status: randomChoice(STATUSES),
          projectId: project.id,
          createdById: creator.id,
          assignedToId: assignee.id,
          startDate: createdDate,
          dueDate: dueDate,
          actualDueDate: actualDueDate,
          dueDateChangeCount: dueDateChangeCount,
          estimatedTime: randomInt(30, 240),
          actualTime: randomInt(10, 120),
          completionPercent: randomInt(0, 100),
          position: i,
        }
      });
      tasksCreated++;
    }
    console.log(`Added tasks to project: ${project.name}`);
  }

  console.log(`\nTask seeding complete! Created ${tasksCreated} dummy tasks in total.`);
}

seedTasks()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
