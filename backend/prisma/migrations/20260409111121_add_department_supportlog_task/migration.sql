-- AlterTable
ALTER TABLE "SupportLog" ADD COLUMN     "taskId" TEXT;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "department" TEXT;

-- AddForeignKey
ALTER TABLE "SupportLog" ADD CONSTRAINT "SupportLog_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE SET NULL ON UPDATE CASCADE;
