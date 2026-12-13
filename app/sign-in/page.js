import { Suspense } from "react";
import SignInForm from "../_components/SignIn";

export const metadata = {
  title: "Sign In",
  description:
    "Sign in to your KickFlow account to access your sneaker cart, orders, wishlist, and seller tools.",
  robots: { index: false, follow: false },
  alternates: {
    canonical: "/sign-in",
  },
};

const Page = function () {
  return (
    <Suspense fallback={null}>
      <SignInForm />
    </Suspense>
  );
};

export default Page;
