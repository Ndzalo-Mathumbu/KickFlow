import AlertDestructive from "../_components/AlertDestructive";
import ResetPassword from "../_components/ResetPassword";
import ResetPasswordEmail from "../_components/ResetPasswordEmail";

export const metadata = {
  title: "Reset Your Password",
  description:
    "Securely reset your KickFlow account password and regain access to your account.",
  robots: { index: false, follow: false },
  alternates: {},
};

const Page = async function ({ searchParams }) {
  const { token } = await searchParams;
  return (
    <>
      <ResetPassword token={token} />
      <ResetPasswordEmail token={token} />
    </>
  );
};
export default Page;
