import PaymentSuccessful from "../_components/PaymentSuccessful";

export const metadata = {
  title: "Payment Successful",
  description:
    "Your payment was successful! Your KickFlow order has been confirmed.",
  robots: { index: false, follow: false },
  alternates: {},
};

const Page = function () {
  return <PaymentSuccessful />;
};

export default Page;
