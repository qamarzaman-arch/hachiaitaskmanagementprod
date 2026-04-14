const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function migrateProcesses() {
  console.log('Starting process migration...');

  // Get all tasks with process field using raw SQL
  const tasks = await prisma.$queryRaw`
    SELECT id, process, "projectId" FROM "Task" WHERE process IS NOT NULL
  `;

  console.log(`Found ${tasks.length} tasks with process field`);

  // Group by project and process
  const processMap = new Map();

  for (const task of tasks) {
    const key = `${task.projectId}:${task.process}`;
    if (!processMap.has(key)) {
      processMap.set(key, {
        projectId: task.projectId,
        name: task.process,
        tasks: []
      });
    }
    processMap.get(key).tasks.push(task.id);
  }

  console.log(`Found ${processMap.size} unique project-process combinations`);

  // Create processes
  for (const [key, data] of processMap) {
    // Check if process already exists
    const existing = await prisma.$queryRaw`
      SELECT id FROM "Process" WHERE "projectId" = ${data.projectId} AND name = ${data.name}
    `;

    let processId;
    if (existing.length > 0) {
      processId = existing[0].id;
      console.log(`Process already exists: ${data.name} for project ${data.projectId}`);
    } else {
      const newProcess = await prisma.process.create({
        data: {
          projectId: data.projectId,
          name: data.name
        }
      });
      processId = newProcess.id;
      console.log(`Created process: ${data.name} for project ${data.projectId}`);
    }

    // Update tasks
    for (const taskId of data.tasks) {
      await prisma.$executeRaw`
        UPDATE "Task" SET "processId" = ${processId} WHERE id = ${taskId}
      `;
    }

    console.log(`Updated ${data.tasks.length} tasks for process ${data.name}`);
  }

  // Handle tasks without process - create a default process per project
  const tasksWithoutProcess = await prisma.$queryRaw`
    SELECT id, "projectId" FROM "Task" WHERE "processId" IS NULL
  `;

  if (tasksWithoutProcess.length > 0) {
    const projectIds = [...new Set(tasksWithoutProcess.map(t => t.projectId))];

    for (const projectId of projectIds) {
      const existingDefault = await prisma.$queryRaw`
        SELECT id FROM "Process" WHERE "projectId" = ${projectId} AND name = 'General'
      `;

      let defaultProcessId;
      if (existingDefault.length > 0) {
        defaultProcessId = existingDefault[0].id;
      } else {
        const defaultProcess = await prisma.process.create({
          data: {
            projectId: projectId,
            name: 'General'
          }
        });
        defaultProcessId = defaultProcess.id;
        console.log(`Created default process for project ${projectId}`);
      }

      const taskIds = tasksWithoutProcess.filter(t => t.projectId === projectId).map(t => t.id);
      if (taskIds.length > 0) {
        for (const taskId of taskIds) {
          await prisma.$executeRaw`
            UPDATE "Task" SET "processId" = ${defaultProcessId} WHERE id = ${taskId}
          `;
        }
      }

      console.log(`Updated ${taskIds.length} tasks to default process for project ${projectId}`);
    }
  }

  console.log('Migration completed!');
}

migrateProcesses()
  .catch(console.error)
  .finally(() => prisma.$disconnect());