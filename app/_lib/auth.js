import GoogleProvider from "next-auth/providers/google";
import { getServerSession } from "next-auth";
import { prisma } from "./data-service";
import { WelcomeEmail } from "./email";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";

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
          placeholder: `johndoe@gamil.com`,
        },
        password: {
          label: `Password`,
          type: `password`,
        },
      },
      // Authenticates password users against User and checks the enum's explicit verified state.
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
        if (newUser) {
          const passwordCheck = await bcrypt.compare(
            credentials.password,
            newUser.password,
          );
          if (!passwordCheck) {
            return null;
          }
          if (passwordCheck) {
            // emailVerified is an enum; FALSE is truthy in JavaScript, so compare the schema value explicitly.
            const userEmailVerified = newUser.emailVerified === "TRUE";

            if (!userEmailVerified) {
              return null;
            }

            if (userEmailVerified) {
              return newUser;
            }
          }
        }
      },
    }),
  ],
  events: {
    async signIn(message) {
      // CreateUser
    },
  },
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

// Reads the current NextAuth session without breaking public storefront routes if auth env vars or cookies are invalid.
export async function getSafeServerSession() {
  try {
    return await getServerSession(authOptions);
  } catch (error) {
    console.error("Unable to resolve server session:", error);
    return null;
  }
}
