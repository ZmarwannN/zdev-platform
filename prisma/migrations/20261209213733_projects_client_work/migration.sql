-- AlterTable
ALTER TABLE "ChangeRequest" ADD COLUMN     "respondedAt" TIMESTAMP(3),
ADD COLUMN     "response" TEXT,
ADD COLUMN     "title" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "Deliverable" ADD COLUMN     "clientNote" TEXT,
ADD COLUMN     "description" TEXT,
ADD COLUMN     "url" TEXT;

-- AlterTable
ALTER TABLE "Milestone" ADD COLUMN     "clientNote" TEXT;

-- AlterTable
ALTER TABLE "ProgressReport" ADD COLUMN     "visibleToClient" BOOLEAN NOT NULL DEFAULT true;
