import ForgotPassword from "../_components/ForgotPassword";
import VerifyEmail from "../_components/VerifyEmail";

export const metadata = {
  title: "Forgot Your Password",
  description:
    "Request a password reset link to securely regain access to your KickFlow account.",
  robots: { index: false, follow: false },
  alternates: {},
};

const Page = async function ({ searchParams }) {
  const { token } = await searchParams;
  return (
    <>
      <ForgotPassword />
    </>
  );
};
export default Page;
