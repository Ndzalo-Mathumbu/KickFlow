-- Additive, non-destructive migration to link Amazon Cognito identities to existing Prisma User records.
-- Preserves all existing User.id integers, password columns, roles, sellers, orders, carts, and marketplace history.

-- CreateEnum
CREATE TYPE "AuthProvider" AS ENUM ('COGNITO_USER_POOL', 'COGNITO_GOOGLE');

-- AlterTable
ALTER TABLE "User"
ADD COLUMN "welcomeEmailSentAt" TIMESTAMP(3),
ADD COLUMN "authMigrationRequired" BOOLEAN NOT NULL DEFAULT false;

-- Backfill welcomeEmailSentAt for all pre-existing users so they never receive duplicate welcome emails.
UPDATE "User"
SET "welcomeEmailSentAt" = "createdAt"
WHERE "welcomeEmailSentAt" IS NULL;

-- CreateTable
CREATE TABLE "UserAuthIdentity" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "provider" "AuthProvider" NOT NULL,
    "providerSubject" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastLoginAt" TIMESTAMP(3),

    CONSTRAINT "UserAuthIdentity_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "UserAuthIdentity_providerSubject_key" ON "UserAuthIdentity"("providerSubject");

-- CreateIndex
CREATE INDEX "UserAuthIdentity_userId_idx" ON "UserAuthIdentity"("userId");

-- CreateIndex
CREATE INDEX "UserAuthIdentity_email_idx" ON "UserAuthIdentity"("email");

-- CreateIndex
CREATE UNIQUE INDEX "UserAuthIdentity_userId_provider_key" ON "UserAuthIdentity"("userId", "provider");

-- AddForeignKey
ALTER TABLE "UserAuthIdentity" ADD CONSTRAINT "UserAuthIdentity_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
