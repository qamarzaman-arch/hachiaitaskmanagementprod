-- AlterTable
ALTER TABLE "Task" ADD COLUMN     "activityType" TEXT,
ADD COLUMN     "clientName" TEXT,
ADD COLUMN     "completionPercent" INTEGER,
ADD COLUMN     "latestComment" TEXT,
ADD COLUMN     "ownerOfProject" TEXT,
ADD COLUMN     "process" TEXT,
ADD COLUMN     "projectPhase" TEXT;

-- AlterTable
ALTER TABLE "_ProjectAssignees" ADD CONSTRAINT "_ProjectAssignees_AB_pkey" PRIMARY KEY ("A", "B");

-- DropIndex
DROP INDEX "_ProjectAssignees_AB_unique";
