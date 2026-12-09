-- AlterTable
ALTER TABLE "Task" ADD COLUMN     "aiRunAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "isAi" BOOLEAN NOT NULL DEFAULT false;
