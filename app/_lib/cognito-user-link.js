import { prisma } from "./data-service.js";
import { WelcomeEmail } from "./email.js";

const WELCOME_MESSAGE = "Welcome to KickFlow 🎉. Thanks for signing up!";

function normalizeEmail(rawEmail) {
  return typeof rawEmail === "string" ? rawEmail.trim().toLowerCase() : "";
}

function deriveDisplayName(idTokenClaims, normalizedEmail) {
  const candidates = [
    idTokenClaims?.name,
    [idTokenClaims?.given_name, idTokenClaims?.family_name].filter(Boolean).join(" "),
    idTokenClaims?.preferred_username,
  ];
  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.trim().length >= 2) {
      return candidate.trim().slice(0, 120);
    }
  }
  const localPart = normalizedEmail.split("@")[0] || "KickFlow Member";
  return localPart
    .replace(/[._-]+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase())
    .slice(0, 120);
}

export function detectCognitoAuthProvider(idTokenClaims) {
  const identities = idTokenClaims?.identities;
  if (Array.isArray(identities)) {
    const isGoogle = identities.some(
      (entry) =>
        String(entry?.providerName || "").toLowerCase() === "google" ||
        String(entry?.providerType || "").toLowerCase() === "google",
    );
    if (isGoogle) return "COGNITO_GOOGLE";
  }

  const cognitoUsername = String(idTokenClaims?.["cognito:username"] || "").toLowerCase();
  if (cognitoUsername.startsWith("google_")) {
    return "COGNITO_GOOGLE";
  }

  return "COGNITO_USER_POOL";
}

function isLegacyGoogleOnlyAccount(user) {
  // NextAuth's Google signup created users without setting emailVerified="TRUE",
  // with password=null, verificationToken=null, and welcomeMessage set.
  return (
    user &&
    user.emailVerified === "FALSE" &&
    user.password === null &&
    user.verificationToken === null &&
    Boolean(user.welcomeMessage)
  );
}

async function sendWelcomeEmailOnce(user) {
  // Atomically claim the welcome email slot so concurrent callbacks or repeat sign-ins never duplicate it.
  const claimed = await prisma.user.updateMany({
    where: {
      id: user.id,
      welcomeEmailSentAt: null,
    },
    data: {
      welcomeEmailSentAt: new Date(),
    },
  });

  if (claimed.count !== 1) {
    return;
  }

  try {
    const { error } = await WelcomeEmail(user.email, user.name);
    if (error) {
      console.error("Welcome email provider returned an error:", error);
    }
  } catch (error) {
    console.error("Unable to send welcome email:", error);
  }
}

/**
 * Resolves a verified Cognito ID token to a canonical Prisma User (preserving Int User.id and Role).
 *
 * Linking rules:
 * 1. Match immutable Cognito `sub` in `UserAuthIdentity` first.
 * 2. Require `email_verified === true` on the cryptographically verified ID token before any email-based linking or signup.
 * 3. Only link to an existing Prisma User if:
 *    - `existingUser.emailVerified === "TRUE"`, OR
 *    - it is a legacy Google-only account (`password === null`, `verificationToken === null`, `welcomeMessage != null`)
 *      and the incoming login is a verified Google login through Cognito.
 * 4. Refuse automatic linking onto unverified legacy password accounts (`emailVerified === "FALSE"` with a password).
 * 5. Create brand-new Prisma users with `emailVerified: "TRUE"` and send exactly one welcome email.
 */
function extractValidAvatarUrl(idTokenClaims) {
  const raw = idTokenClaims?.picture;
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("https://")) return null;
  return trimmed;
}

function extractExplicitProviderName(idTokenClaims) {
  const candidates = [
    idTokenClaims?.name,
    [idTokenClaims?.given_name, idTokenClaims?.family_name].filter(Boolean).join(" "),
  ];
  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.trim().length >= 2) {
      return candidate.trim().slice(0, 120);
    }
  }
  return null;
}

export async function resolveAndLinkCognitoUser(verifiedIdToken) {
  const sub = typeof verifiedIdToken?.sub === "string" ? verifiedIdToken.sub.trim() : "";
  const normalizedEmail = normalizeEmail(verifiedIdToken?.email);
  const tokenEmailVerified = verifiedIdToken?.email_verified === true;
  const provider = detectCognitoAuthProvider(verifiedIdToken);
  const picture = extractValidAvatarUrl(verifiedIdToken);
  const explicitName = extractExplicitProviderName(verifiedIdToken);

  if (!sub) {
    const err = new Error("Cognito identity subject is missing.");
    err.code = "COGNITO_SUB_MISSING";
    throw err;
  }

  const now = new Date();

  // 1. Direct lookup by immutable Cognito `sub`.
  const existingIdentity = await prisma.userAuthIdentity.findUnique({
    where: { providerSubject: sub },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          avatar: true,
          role: true,
          emailVerified: true,
          authMigrationRequired: true,
        },
      },
    },
  });

  if (existingIdentity?.user) {
    const updates = [];
    updates.push(
      prisma.userAuthIdentity.update({
        where: { id: existingIdentity.id },
        data: {
          lastLoginAt: now,
          ...(normalizedEmail && existingIdentity.email !== normalizedEmail
            ? { email: normalizedEmail }
            : {}),
        },
      }),
    );

    const userUpdateData = {};
    if (existingIdentity.user.authMigrationRequired) {
      userUpdateData.authMigrationRequired = false;
    }
    if (picture && existingIdentity.user.avatar !== picture) {
      userUpdateData.avatar = picture;
    }
    if (
      explicitName &&
      existingIdentity.user.name !== explicitName &&
      existingIdentity.user.name.toLowerCase() ===
        (normalizedEmail.split("@")[0] || "").replace(/[._-]+/g, " ").toLowerCase()
    ) {
      userUpdateData.name = explicitName;
    }
    if (tokenEmailVerified && existingIdentity.user.emailVerified !== "TRUE") {
      userUpdateData.emailVerified = "TRUE";
    }
    if (Object.keys(userUpdateData).length > 0) {
      updates.push(
        prisma.user.update({
          where: { id: existingIdentity.user.id },
          data: userUpdateData,
        }),
      );
    }

    await prisma.$transaction(updates);
    return {
      user: {
        ...existingIdentity.user,
        name: userUpdateData.name || existingIdentity.user.name,
        avatar: picture || existingIdentity.user.avatar,
      },
      isNewUser: false,
      linkedExisting: false,
    };
  }

  // 2. Email-based linking or new user creation strictly requires verified email from Cognito.
  if (!normalizedEmail || !tokenEmailVerified) {
    const err = new Error("Your email address must be verified before signing in.");
    err.code = "EMAIL_NOT_VERIFIED";
    throw err;
  }

  // 3. Check for an existing Prisma user (case-insensitive to prevent duplicate accounts).
  const existingUser = await prisma.user.findFirst({
    where: {
      email: {
        equals: normalizedEmail,
        mode: "insensitive",
      },
    },
    select: {
      id: true,
      name: true,
      email: true,
      avatar: true,
      role: true,
      emailVerified: true,
      password: true,
      verificationToken: true,
      welcomeMessage: true,
      welcomeEmailSentAt: true,
      authMigrationRequired: true,
    },
  });

  if (existingUser) {
    const canLinkVerified = existingUser.emailVerified === "TRUE";
    const canLinkLegacyGoogle =
      provider === "COGNITO_GOOGLE" && isLegacyGoogleOnlyAccount(existingUser);

    if (!canLinkVerified && !canLinkLegacyGoogle) {
      const err = new Error(
        "An unverified legacy account exists for this email. Automatic linking is blocked for security.",
      );
      err.code = "UNVERIFIED_EXISTING_ACCOUNT";
      throw err;
    }

    const linkedUser = await prisma.$transaction(async (tx) => {
      await tx.userAuthIdentity.upsert({
        where: {
          userId_provider: {
            userId: existingUser.id,
            provider,
          },
        },
        update: {
          providerSubject: sub,
          email: normalizedEmail,
          lastLoginAt: now,
        },
        create: {
          userId: existingUser.id,
          provider,
          providerSubject: sub,
          email: normalizedEmail,
          lastLoginAt: now,
        },
      });

      const userData = {};
      if (canLinkLegacyGoogle && existingUser.emailVerified !== "TRUE") {
        userData.emailVerified = "TRUE";
      }
      if (existingUser.authMigrationRequired) {
        userData.authMigrationRequired = false;
      }
      if (picture && existingUser.avatar !== picture) {
        userData.avatar = picture;
      }
      if (!existingUser.welcomeEmailSentAt) {
        userData.welcomeEmailSentAt = now;
      }

      if (Object.keys(userData).length > 0) {
        return tx.user.update({
          where: { id: existingUser.id },
          data: userData,
          select: {
            id: true,
            name: true,
            email: true,
            avatar: true,
            role: true,
          },
        });
      }

      return {
        id: existingUser.id,
        name: existingUser.name,
        email: existingUser.email,
        avatar: existingUser.avatar,
        role: existingUser.role,
      };
    });

    return {
      user: linkedUser,
      isNewUser: false,
      linkedExisting: true,
    };
  }

  // 4. Brand-new KickFlow user: create User + UserAuthIdentity atomically.
  const displayName = deriveDisplayName(verifiedIdToken, normalizedEmail);

  let createdUser;
  try {
    createdUser = await prisma.user.create({
      data: {
        name: displayName,
        email: normalizedEmail,
        password: null,
        avatar: picture,
        emailVerified: "TRUE",
        welcomeMessage: WELCOME_MESSAGE,
        authIdentities: {
          create: {
            provider,
            providerSubject: sub,
            email: normalizedEmail,
            lastLoginAt: now,
          },
        },
      },
      select: {
        id: true,
        name: true,
        email: true,
        avatar: true,
        role: true,
      },
    });
  } catch (createError) {
    // Handle concurrent first-login race condition cleanly without creating duplicates.
    if (createError?.code === "P2002") {
      const retryIdentity = await prisma.userAuthIdentity.findUnique({
        where: { providerSubject: sub },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              avatar: true,
              role: true,
            },
          },
        },
      });
      if (retryIdentity?.user) {
        return {
          user: retryIdentity.user,
          isNewUser: false,
          linkedExisting: false,
        };
      }
    }
    throw createError;
  }

  await sendWelcomeEmailOnce(createdUser);

  return {
    user: createdUser,
    isNewUser: true,
    linkedExisting: false,
  };
}
