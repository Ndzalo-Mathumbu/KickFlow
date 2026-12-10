import { prisma } from "../_lib/data-service";
import AlertDestructive from "./AlertDestructive";

// Checks that a password reset token exists and is still within its schema-stored expiry before rendering the reset flow.
const ResetPasswordEmail = async function ({ token }) {
  if (!token) {
    return (
      <AlertDestructive invalidLink="This reset password link is invalid 😕." />
    );
  }

  const user = await prisma.user.findFirst({
    where: { forgotPasswordToken: token },
    select: {
      id: true,
      emailVerified: true,
      forgotPasswordTokenExpires: true,
      email: true,
    },
  });

  if (!user) {
    return (
      <AlertDestructive userNoFound="Password reset link is invalid or has already been used 😕." />
    );
  }

  const expiresAt = user.forgotPasswordTokenExpires
    ? new Date(user.forgotPasswordTokenExpires)
    : null;

  if (
    !expiresAt ||
    Number.isNaN(expiresAt.valueOf()) ||
    expiresAt <= new Date()
  ) {
    return (
      <AlertDestructive expiredLink="This reset password link has expired 😕." />
    );
  }

};

export default ResetPasswordEmail;
