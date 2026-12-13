import { cookies } from "next/headers";
import GoogleProvider from "next-auth/providers/google";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { prisma } from "./data-service";
import { WelcomeEmail } from "./email";
import {
  COGNITO_ACCESS_COOKIE,
  isCognitoConfigured,
  verifyCognitoAccessToken,
} from "./cognito";

// Legacy NextAuth configuration retained temporarily for safe rollback until Cognito verification completes.
export const authOptions = {
  secret: process.env.NEXTAUTH_SECRET,
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID_KEY ?? "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET_KEY ?? "",
    }),
    Credentials({
      name: `Credentials`,
      credentials: {
        email: {
          label: `Email`,
          type: `email`,
          placeholder: `johndoe@gmail.com`,
        },
        password: {
          label: `Password`,
          type: `password`,
        },
      },
      async authorize(credentials) {
        const newUser = await prisma.user.findUnique({
          where: { email: credentials.email },
          select: {
            password: true,
            emailVerified: true,
            email: true,
            name: true,
            avatar: true,
          },
        });
        if (!newUser?.password) {
          return null;
        }
        const passwordCheck = await bcrypt.compare(
          credentials.password,
          newUser.password,
        );
        if (!passwordCheck || newUser.emailVerified !== "TRUE") {
          return null;
        }
        return newUser;
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        const dbUser = await prisma.user.findUnique({
          where: { email: user.email },
        });
        if (!dbUser) {
          const newUserTwo = await prisma.user.create({
            data: {
              email: user.email,
              name: user.name,
              avatar: user.image,
              welcomeMessage: "Welcome to KickFlow 🎉. Thanks for signing up!",
            },
          });
          try {
            await WelcomeEmail(newUserTwo.email, newUserTwo.name);
          } catch (error) {
            console.error("Unable to send welcome email:", error);
          }
          token.id = newUserTwo.id;
        } else {
          token.id = dbUser.id;
        }
        token.email = user.email;
      }
      return token;
    },
    async session({ session, token }) {
      session.user.id = token.id;
      return session;
    },
  },
};

/**
 * Verifies the HttpOnly Cognito access token cookie against Cognito's JWKS
 * and resolves the authoritative Prisma User record (preserving Int User.id and Role).
 */
export async function getCognitoServerSession() {
  if (!isCognitoConfigured()) {
    return null;
  }

  try {
    const cookieStore = await cookies();
    const accessToken = cookieStore.get(COGNITO_ACCESS_COOKIE)?.value;
    if (!accessToken) {
      return null;
    }

    const verifiedAccess = await verifyCognitoAccessToken(accessToken);
    if (!verifiedAccess?.sub) {
      return null;
    }

    const identity = await prisma.userAuthIdentity.findUnique({
      where: { providerSubject: verifiedAccess.sub },
      select: {
        provider: true,
        providerSubject: true,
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

    if (!identity?.user) {
      return null;
    }

    return {
      user: {
        id: identity.user.id,
        name: identity.user.name,
        email: identity.user.email,
        image: identity.user.avatar,
        role: identity.user.role,
        cognitoSub: identity.providerSubject,
        authProvider: identity.provider,
      },
    };
  } catch (error) {
    // Expired/invalid tokens fail closed cleanly so public storefront routes remain resilient.
    if (error?.name !== "JwtExpiredError") {
      console.error("Unable to resolve Cognito server session:", error?.message || error);
    }
    return null;
  }
}

// Primary server session resolver used across Server Components, Server Actions, and API routes.
export async function getSafeServerSession() {
  return getCognitoServerSession();
}
