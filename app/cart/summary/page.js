import CartSummaryClient from "../../_components/CartSummaryClient";
import { getSafeServerSession } from "../../_lib/auth";
import { buildCartSnapshot } from "../../_lib/cart-service";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Order Summary",
  description:
    "Review your KickFlow order summary, seller payment breakdown, delivery location, and proceed to secure checkout.",
};

// Dedicated Order Summary route (/cart/summary) for mobile and tablet viewports without recommended sneaker clutter.
export default async function CartSummaryPage({ searchParams }) {
  const session = await getSafeServerSession();
  const userID = Number(session?.user?.id);
  const isAuthenticated = Number.isSafeInteger(userID) && userID > 0;

  const resolvedParams = (await searchParams) ?? {};
  const rawCouponsParam = Array.isArray(resolvedParams.coupons)
    ? resolvedParams.coupons[0]
    : resolvedParams.coupons;
  const initialCouponCodes =
    typeof rawCouponsParam === "string" && rawCouponsParam.trim().length > 0
      ? rawCouponsParam.split(",").map((code) => code.trim()).filter(Boolean)
      : [];

  let initialSnapshot = null;
  if (isAuthenticated) {
    try {
      initialSnapshot = await buildCartSnapshot(userID, initialCouponCodes);
    } catch (error) {
      console.error("Failed to load cart order summary:", error);
    }
  }

  return (
    <CartSummaryClient
      initialSnapshot={initialSnapshot}
      isAuthenticated={isAuthenticated}
    />
  );
}
