-- CreateEnum
CREATE TYPE "DriftStatus" AS ENUM ('ACTIVE', 'SETTLED');

-- CreateEnum
CREATE TYPE "RelicType" AS ENUM ('MEMORY', 'DECISION', 'PLAN', 'COLLECTION', 'QUOTE', 'MILESTONE');

-- CreateEnum
CREATE TYPE "RelicStatus" AS ENUM ('ACTIVE', 'COMPLETED', 'ARCHIVED');

-- AlterTable
ALTER TABLE "Message" ADD COLUMN     "driftId" TEXT,
ADD COLUMN     "returnedFromId" TEXT;

-- CreateTable
CREATE TABLE "Drift" (
    "id" TEXT NOT NULL,
    "roomId" TEXT NOT NULL,
    "originMessageId" TEXT NOT NULL,
    "creatorId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "status" "DriftStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastActivityAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Drift_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Relic" (
    "id" TEXT NOT NULL,
    "roomId" TEXT NOT NULL,
    "creatorId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "type" "RelicType" NOT NULL,
    "status" "RelicStatus" NOT NULL DEFAULT 'ACTIVE',
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "Relic_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RelicItem" (
    "id" TEXT NOT NULL,
    "relicId" TEXT NOT NULL,
    "messageId" TEXT NOT NULL,
    "addedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RelicItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RelicActivity" (
    "id" TEXT NOT NULL,
    "relicId" TEXT NOT NULL,
    "actorId" TEXT,
    "type" TEXT NOT NULL,
    "data" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RelicActivity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RelicVote" (
    "relicId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "optionId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RelicVote_pkey" PRIMARY KEY ("relicId","userId")
);

-- CreateTable
CREATE TABLE "RoomEvent" (
    "id" TEXT NOT NULL,
    "roomId" TEXT NOT NULL,
    "actorId" TEXT,
    "type" TEXT NOT NULL,
    "entityId" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RoomEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RoomChapter" (
    "id" TEXT NOT NULL,
    "roomId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RoomChapter_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Drift_roomId_idx" ON "Drift"("roomId");

-- CreateIndex
CREATE INDEX "Drift_originMessageId_idx" ON "Drift"("originMessageId");

-- CreateIndex
CREATE INDEX "Relic_roomId_idx" ON "Relic"("roomId");

-- CreateIndex
CREATE INDEX "RelicItem_messageId_idx" ON "RelicItem"("messageId");

-- CreateIndex
CREATE UNIQUE INDEX "RelicItem_relicId_messageId_key" ON "RelicItem"("relicId", "messageId");

-- CreateIndex
CREATE INDEX "RelicActivity_relicId_createdAt_idx" ON "RelicActivity"("relicId", "createdAt");

-- CreateIndex
CREATE INDEX "RoomEvent_roomId_createdAt_idx" ON "RoomEvent"("roomId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "RoomChapter_roomId_key_key" ON "RoomChapter"("roomId", "key");

-- CreateIndex
CREATE UNIQUE INDEX "Message_returnedFromId_key" ON "Message"("returnedFromId");

-- CreateIndex
CREATE INDEX "Message_driftId_createdAt_idx" ON "Message"("driftId", "createdAt");

-- AddForeignKey
ALTER TABLE "Message" ADD CONSTRAINT "Message_driftId_fkey" FOREIGN KEY ("driftId") REFERENCES "Drift"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Message" ADD CONSTRAINT "Message_returnedFromId_fkey" FOREIGN KEY ("returnedFromId") REFERENCES "Message"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Drift" ADD CONSTRAINT "Drift_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "Room"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Drift" ADD CONSTRAINT "Drift_originMessageId_fkey" FOREIGN KEY ("originMessageId") REFERENCES "Message"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Drift" ADD CONSTRAINT "Drift_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Relic" ADD CONSTRAINT "Relic_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "Room"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Relic" ADD CONSTRAINT "Relic_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RelicItem" ADD CONSTRAINT "RelicItem_relicId_fkey" FOREIGN KEY ("relicId") REFERENCES "Relic"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RelicItem" ADD CONSTRAINT "RelicItem_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "Message"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RelicItem" ADD CONSTRAINT "RelicItem_addedById_fkey" FOREIGN KEY ("addedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RelicActivity" ADD CONSTRAINT "RelicActivity_relicId_fkey" FOREIGN KEY ("relicId") REFERENCES "Relic"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RelicActivity" ADD CONSTRAINT "RelicActivity_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RelicVote" ADD CONSTRAINT "RelicVote_relicId_fkey" FOREIGN KEY ("relicId") REFERENCES "Relic"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RelicVote" ADD CONSTRAINT "RelicVote_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoomEvent" ADD CONSTRAINT "RoomEvent_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "Room"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoomEvent" ADD CONSTRAINT "RoomEvent_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoomChapter" ADD CONSTRAINT "RoomChapter_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "Room"("id") ON DELETE CASCADE ON UPDATE CASCADE;

