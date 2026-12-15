-- AlterTable
ALTER TABLE "Bookmark" ADD COLUMN "pinned" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "Bookmark_userId_archived_pinned_idx" ON "Bookmark"("userId", "archived", "pinned");
