import VerifyEmail from "../_components/VerifyEmail";

export const metadata = {
  title: "Verify Your Email",
  description:
    "Verify your email address to complete your KickFlow account registration and access your account.",
  robots: { index: false, follow: false },
  alternates: {},
};

const Page = async function ({ searchParams }) {
  const { token } = await searchParams;

  return <VerifyEmail token={token} />;
};

// Next.js requires each route page to export an active React component.
export default Page;
