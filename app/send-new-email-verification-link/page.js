import SendNewEmailLink from "../_components/SendNewVerificationEmailLink";
import VerifySendNewEmailVerificationLink from "../_components/VerifySendNewEmailVerificationLink";

export const metadata = {
  title: "Resend Email Verification",
  description:
    "Request a new email verification link to verify your KickFlow account.",
  robots: { index: false, follow: false },
  alternates: {},
};

const Page = async function ({ searchParams }) {
  const { token } = await searchParams;
  return (
    <>
      <SendNewEmailLink />
    </>
  );
};
export default Page;
