#!/usr/bin/env node
import "dotenv/config";
import crypto from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import {
  AdminCreateUserCommand,
  AdminGetUserCommand,
  AdminSetUserPasswordCommand,
  CognitoIdentityProviderClient,
} from "@aws-sdk/client-cognito-identity-provider";

/**
 * Safe, idempotent existing-user provisioning script for Amazon Cognito (Password Reset migration).
 *
 * Behavior:
 * - Defaults to --dry-run (reads Prisma User records and reports actions without writing to AWS or PostgreSQL).
 * - Requires --execute to create Cognito users and link UserAuthIdentity rows.
 * - Skips synthetic @example.com / @*.example.com accounts unless --include-synthetic is explicitly passed.
 * - NEVER auto-verifies unverified legacy password users (emailVerified === "FALSE" && password !== null).
 * - Preserves all Prisma User.id integers, roles, sellers, carts, orders, and relationships.
 * - Transitions created Cognito users from FORCE_CHANGE_PASSWORD -> CONFIRMED using a discarded high-entropy
 *   random password so standard ForgotPasswordCommand works at any time without a User Migration Lambda.
 */

const args = new Set(process.argv.slice(2));
const EXECUTE = args.has("--execute");
const INCLUDE_SYNTHETIC = args.has("--include-synthetic");

const userPoolId = (process.env.COGNITO_USER_POOL_ID || "").trim();
const region =
  (process.env.COGNITO_REGION || "").trim() ||
  (userPoolId.includes("_") ? userPoolId.split("_")[0] : "") ||
  "eu-west-1";

function isSyntheticEmail(email) {
  const lower = email.toLowerCase();
  return lower.endsWith("@example.com") || lower.endsWith(".example.com");
}

function isLegacyGoogleOnlyAccount(user) {
  return (
    user.emailVerified === "FALSE" &&
    user.password === null &&
    user.verificationToken === null &&
    Boolean(user.welcomeMessage)
  );
}

function generateDiscardedRandomPassword() {
  // Meets strict Cognito password policy (upper, lower, digit, symbol, 32+ chars); never logged or stored.
  const randomHex = crypto.randomBytes(16).toString("hex");
  return `Kf!${randomHex}A9#z`;
}

function extractSubFromAttributes(attributes = []) {
  const attr = attributes.find((item) => item?.Name === "sub");
  return attr?.Value || null;
}

async function ensureCognitoConfirmedUser(idpClient, email, name) {
  try {
    const existing = await idpClient.send(
      new AdminGetUserCommand({
        UserPoolId: userPoolId,
        Username: email,
      }),
    );
    const sub = extractSubFromAttributes(existing.UserAttributes);
    return { sub, createdInCognito: false, status: existing.UserStatus };
  } catch (err) {
    if (err?.name !== "UserNotFoundException") {
      throw err;
    }
  }

  const created = await idpClient.send(
    new AdminCreateUserCommand({
      UserPoolId: userPoolId,
      Username: email,
      MessageAction: "SUPPRESS",
      UserAttributes: [
        { Name: "email", Value: email },
        { Name: "email_verified", Value: "true" },
        ...(name ? [{ Name: "name", Value: name }] : []),
      ],
    }),
  );

  // Immediately move out of FORCE_CHANGE_PASSWORD into CONFIRMED so self-service ForgotPassword works.
  await idpClient.send(
    new AdminSetUserPasswordCommand({
      UserPoolId: userPoolId,
      Username: email,
      Password: generateDiscardedRandomPassword(),
      Permanent: true,
    }),
  );

  const sub = extractSubFromAttributes(created.User?.Attributes);
  return { sub, createdInCognito: true, status: "CONFIRMED" };
}

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is required.");
  }
  if (EXECUTE && !userPoolId) {
    throw new Error("COGNITO_USER_POOL_ID is required for --execute.");
  }

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  });

  try {
    const users = await prisma.user.findMany({
      include: { authIdentities: true },
      orderBy: { id: "asc" },
    });

    // Guard against case-insensitive email collisions before doing any writes.
    const seenEmails = new Map();
    const collisions = [];
    for (const user of users) {
      const key = user.email.trim().toLowerCase();
      if (seenEmails.has(key)) {
        collisions.push({ email: key, ids: [seenEmails.get(key), user.id] });
      } else {
        seenEmails.set(key, user.id);
      }
    }
    if (collisions.length > 0) {
      console.error("ABORTED: Case-insensitive duplicate emails found:", collisions);
      process.exit(1);
    }

    const idpClient = EXECUTE ? new CognitoIdentityProviderClient({ region }) : null;
    const report = {
      mode: EXECUTE ? "EXECUTE" : "DRY_RUN",
      includeSynthetic: INCLUDE_SYNTHETIC,
      region,
      totalUsers: users.length,
      counts: {
        provisioned: 0,
        alreadyLinked: 0,
        legacyGoogleDeferredToGoogleSignIn: 0,
        skippedUnverifiedPassword: 0,
        skippedSynthetic: 0,
        errors: 0,
      },
      details: [],
    };

    for (const user of users) {
      const normalizedEmail = user.email.trim().toLowerCase();

      if (!INCLUDE_SYNTHETIC && isSyntheticEmail(normalizedEmail)) {
        report.counts.skippedSynthetic += 1;
        report.details.push({
          userId: user.id,
          role: user.role,
          action: "SKIPPED_SYNTHETIC",
        });
        continue;
      }

      const alreadyHasCognitoPoolIdentity = user.authIdentities.some(
        (identity) => identity.provider === "COGNITO_USER_POOL",
      );
      if (alreadyHasCognitoPoolIdentity) {
        report.counts.alreadyLinked += 1;
        report.details.push({
          userId: user.id,
          role: user.role,
          action: "ALREADY_LINKED",
        });
        continue;
      }

      // Legacy Google-only accounts (password === null) link automatically when they sign in with Google via Cognito.
      if (isLegacyGoogleOnlyAccount(user)) {
        report.counts.legacyGoogleDeferredToGoogleSignIn += 1;
        report.details.push({
          userId: user.id,
          role: user.role,
          action: "LEGACY_GOOGLE_AUTO_LINK_ON_SIGNIN",
        });
        continue;
      }

      // Never auto-verify unverified legacy password accounts.
      if (user.emailVerified !== "TRUE") {
        report.counts.skippedUnverifiedPassword += 1;
        report.details.push({
          userId: user.id,
          role: user.role,
          action: "SKIPPED_UNVERIFIED_PASSWORD_USER",
        });
        continue;
      }

      if (!EXECUTE) {
        report.counts.provisioned += 1;
        report.details.push({
          userId: user.id,
          role: user.role,
          action: "WOULD_PROVISION_IN_COGNITO_AND_LINK",
        });
        continue;
      }

      try {
        const cognitoResult = await ensureCognitoConfirmedUser(
          idpClient,
          normalizedEmail,
          user.name,
        );
        if (!cognitoResult.sub) {
          throw new Error("Cognito did not return a sub attribute.");
        }

        await prisma.$transaction([
          prisma.userAuthIdentity.upsert({
            where: {
              userId_provider: {
                userId: user.id,
                provider: "COGNITO_USER_POOL",
              },
            },
            update: {
              providerSubject: cognitoResult.sub,
              email: normalizedEmail,
            },
            create: {
              userId: user.id,
              provider: "COGNITO_USER_POOL",
              providerSubject: cognitoResult.sub,
              email: normalizedEmail,
            },
          }),
          prisma.user.update({
            where: { id: user.id },
            data: {
              authMigrationRequired: true,
              welcomeEmailSentAt: user.welcomeEmailSentAt ?? user.createdAt,
            },
          }),
        ]);

        report.counts.provisioned += 1;
        report.details.push({
          userId: user.id,
          role: user.role,
          action: cognitoResult.createdInCognito
            ? "PROVISIONED_AND_LINKED"
            : "LINKED_EXISTING_COGNITO_USER",
        });
      } catch (err) {
        report.counts.errors += 1;
        report.details.push({
          userId: user.id,
          role: user.role,
          action: "ERROR",
          message: err?.message || String(err),
        });
      }
    }

    console.log(JSON.stringify(report, null, 2));
    if (report.counts.errors > 0) {
      process.exitCode = 1;
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error("Migration script failed:", error?.message || error);
  process.exit(1);
});
