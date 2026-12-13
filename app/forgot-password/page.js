import { Suspense } from "react";
import ForgotPassword from "../_components/ForgotPassword";

export const metadata = {
  title: "Forgot Your Password",
  description:
    "Request a password reset verification code to securely regain access to your KickFlow account.",
  robots: { index: false, follow: false },
  alternates: {},
};

const Page = function () {
  return (
    <Suspense fallback={null}>
      <ForgotPassword />
    </Suspense>
  );
};

export default Page;
