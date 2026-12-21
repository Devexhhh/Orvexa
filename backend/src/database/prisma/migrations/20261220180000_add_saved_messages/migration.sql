-- AlterTable
ALTER TABLE "Room" ADD COLUMN "savedForId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Room_savedForId_key" ON "Room"("savedForId");

-- AddForeignKey
ALTER TABLE "Room" ADD CONSTRAINT "Room_savedForId_fkey" FOREIGN KEY ("savedForId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
