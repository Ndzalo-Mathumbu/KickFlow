import PaymentCancelled from "../_components/PaymentCancelled";

export const metadata = {
  title: "Payment Cancelled",
  description:
    "Your payment was cancelled. Return to KickFlow to review your order and try again.",
  robots: { index: false, follow: false },
  alternates: {},
};

const Page = function () {
  return <PaymentCancelled />;
};

export default Page;
