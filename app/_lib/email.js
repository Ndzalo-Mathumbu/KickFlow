import { Resend } from "resend";

let resendClient = null;

function getResendClient() {
  if (!resendClient) {
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      throw new Error("RESEND_API_KEY is not configured.");
    }
    resendClient = new Resend(apiKey);
  }
  return resendClient;
}

function getFromAddress() {
  return process.env.RESEND_FROM_EMAIL?.trim() || "KickFlow <onboarding@resend.dev>";
}

export async function WelcomeEmail(userEmail, userName) {
  const resend = getResendClient();
  const { data, error } = await resend.emails.send({
    from: getFromAddress(),
    to: userEmail,
    subject: "Welcome to KickFlow 🎉",
    html: `
      <h1>Welcome ${userName}</h1>
      <p>Thanks for joining KickFlow...</p>
    `,
  });
  return { data, error };
}

export async function VerifyEmail(userEmail, userName, token) {
  const resend = getResendClient();
  const { data, error } = await resend.emails.send({
    from: getFromAddress(),
    to: userEmail,
    subject: "Verify your KickFlow account",
    html: `
      <h1>Welcome ${userName}</h1>
      <p>Thanks for joining KickFlow. Click the following button to verify your email.</p>
     <a
  href="${process.env.NEXT_PUBLIC_URL}/sign-in?token=${token}&verified=true"
  style="
    display:inline-block;
    background:#7c3aed;
    color:white;
    padding:14px 24px;
    text-decoration:none;
    border-radius:8px;
    font-weight:bold;
  "
>
  Verify Email
</a>
    `,
  });
  return { data, error };
}

export async function ResetPasswordEmail(userEmail, userName, token, userID) {
  const resend = getResendClient();
  const { data, error } = await resend.emails.send({
    from: getFromAddress(),
    to: userEmail,
    subject: "Reset your KickFlow password",
    html: `
      <h1>Welcome ${userName}</h1>
      <p>Here is your password resetting link click the following button to continue.</p>
     <a
  href="${process.env.NEXT_PUBLIC_URL}/reset-password?token=${token}&id=${userID}"
  style="
    display:inline-block;
    background:#7c3aed;
    color:white;
    padding:14px 24px;
    text-decoration:none;
    border-radius:8px;
    font-weight:bold;
  "
>
  Continue
</a>
    `,
  });
  return { data, error };
}
