-- CreateTable
CREATE TABLE "Workload" (
    "id" TEXT NOT NULL,
    "peName" TEXT NOT NULL,
    "project" TEXT NOT NULL,
    "task" TEXT NOT NULL,
    "occupancy" DOUBLE PRECISION NOT NULL,
    "bandwidth" DOUBLE PRECISION NOT NULL,
    "reviewer" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Workload_pkey" PRIMARY KEY ("id")
);
