import SignUpForm from "../_components/SignUp";

export const metadata = {
  title: "Create Your Account",
  description:
    "Join KickFlow and become part of a sneaker marketplace where you can discover, buy and sell sneakers.",
  robots: { index: false, follow: false },
  alternates: {},
};

const Page = function () {
  return <SignUpForm />;
};

export default Page;
