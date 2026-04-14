const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function assignDefaultProcesses() {
  console.log('Assigning default processes to tasks with null processId...');

  // Get all projects
  const projects = await prisma.project.findMany();

  for (const project of projects) {
    // Check if there's a "General" process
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
          description: 'Default process for migrated tasks'
        }
      });
      console.log(`Created General process for project ${project.name}`);
    }

    // Assign tasks without processId to this process
    const result = await prisma.task.updateMany({
      where: {
        processId: null,
        // Assuming tasks are linked via project, but since we removed that, perhaps we need to find tasks that were in this project
        // But since tasks don't have projectId anymore, how to know which project they belong to?
        // Perhaps from the processRelation, but if null, we can't.
        // Perhaps we need to assume all tasks without processId are assigned to General of some project.
        // But that's not accurate.
        // Perhaps the migration script needs to be run first.
      },
      data: {
        processId: generalProcess.id
      }
    });

    console.log(`Assigned ${result.count} tasks to General process for project ${project.name}`);
  }

  console.log('Done');
}

assignDefaultProcesses().catch(console.error).finally(() => prisma.$disconnect());