import { Suspense } from "react";
import ResetPassword from "../_components/ResetPassword";

export const metadata = {
  title: "Reset Your Password",
  description:
    "Securely reset your KickFlow account password using your verification code.",
  robots: { index: false, follow: false },
  alternates: {},
};

const Page = function () {
  return (
    <Suspense fallback={null}>
      <ResetPassword />
    </Suspense>
  );
};

export default Page;
