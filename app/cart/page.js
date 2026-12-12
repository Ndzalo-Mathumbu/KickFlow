import CartClient from "../_components/CartClient";
import { getSafeServerSession } from "../_lib/auth";
import { buildCartSnapshot, getCartRecommendations } from "../_lib/cart-service";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Your Cart",
  description:
    "Review your KickFlow sneaker cart across independent sellers, apply seller promo codes, and proceed to secure checkout.",
};

// Loads the authenticated buyer's authoritative multi-seller cart snapshot and real catalog recommendations.
export default async function CartPage() {
  const session = await getSafeServerSession();
  const userID = Number(session?.user?.id);
  const isAuthenticated = Number.isSafeInteger(userID) && userID > 0;

  let initialSnapshot = null;
  let recommendations = [];

  try {
    if (isAuthenticated) {
      initialSnapshot = await buildCartSnapshot(userID, []);
    }
    recommendations = await getCartRecommendations(
      isAuthenticated ? userID : undefined,
      initialSnapshot?.cartProductIds ?? [],
      6,
    );
  } catch (error) {
    console.error("Failed to load cart page data:", error);
  }

  return (
    <CartClient
      initialSnapshot={initialSnapshot}
      initialRecommendations={recommendations}
      isAuthenticated={isAuthenticated}
    />
  );
}
