const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function createDefaultProcessesAndAssignTasks() {
  console.log('Creating default processes and assigning tasks...');

  // Get all projects
  const projects = await prisma.project.findMany();

  if (projects.length === 0) {
    console.log('No projects found');
    return;
  }

  // Create a "General" process for each project
  const processMap = {};
  for (const project of projects) {
    let generalProcess = await prisma.process.findFirst({
      where: {
        projectId: project.id,
        name: 'General'
      }
    });

    if (!generalProcess) {
      generalProcess = await prisma.process.create({
        data: {
          projectId: project.id,
          name: 'General',
          description: 'Default process for tasks'
        }
      });
      console.log(`Created General process for project ${project.name}`);
    }

    processMap[project.id] = generalProcess.id;
  }

  // Assign all tasks with null processId to the General process of the first project
  const firstProjectId = projects[0].id;
  const generalProcessId = processMap[firstProjectId];

  const result = await prisma.task.updateMany({
    where: {
      processId: null
    },
    data: {
      processId: generalProcessId
    }
  });

  console.log(`Assigned ${result.count} tasks to General process of project ${projects[0].name}`);

  console.log('Done');
}

createDefaultProcessesAndAssignTasks().catch(console.error).finally(() => prisma.$disconnect());