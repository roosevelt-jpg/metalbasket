-- AlterTable
ALTER TABLE "User" ADD COLUMN "telegramInGroup" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "telegramGroupJoinedAt" TIMESTAMP(3),
ADD COLUMN "telegramGroupKickedAt" TIMESTAMP(3),
ADD COLUMN "telegramGroupInviteLink" TEXT,
ADD COLUMN "telegramGroupInviteExpiresAt" TIMESTAMP(3),
ADD COLUMN "accessExpiresAt" TIMESTAMP(3);
