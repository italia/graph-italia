-- Author of charts, dashboards and data sources: with the project owner, the
-- only one who can delete them; members of an organization the project is
-- shared with can edit but not delete. Unknown (NULL) for existing rows, which
-- only the project owner can then delete.

-- AlterTable
ALTER TABLE "Chart" ADD COLUMN "createdById" TEXT;
ALTER TABLE "Dashboard" ADD COLUMN "createdById" TEXT;
ALTER TABLE "DataSource" ADD COLUMN "createdById" TEXT;

-- AddForeignKey
ALTER TABLE "Chart" ADD CONSTRAINT "Chart_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Dashboard" ADD CONSTRAINT "Dashboard_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "DataSource" ADD CONSTRAINT "DataSource_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
