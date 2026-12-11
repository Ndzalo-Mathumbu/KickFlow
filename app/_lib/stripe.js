import Stripe from "stripe";

let stripeClient = null;

export function getStripeClient() {
  if (!stripeClient) {
    const secretKey = process.env.STRIPE_SECRET_KEY;
    if (!secretKey) {
      throw new Error("STRIPE_SECRET_KEY is not configured.");
    }
    stripeClient = new Stripe(secretKey);
  }
  return stripeClient;
}

// Creates Stripe line items from server-calculated OrderItems snapshots and tags the session for verified webhook reconciliation.
export const createCheckoutSession = async (
  orderID,
  orderUserID,
  cartItemsAll,
) => {
  const stripe = getStripeClient();
  const session = await stripe.checkout.sessions.create({
    mode: "payment",

    payment_method_types: ["card"],

    line_items: cartItemsAll.map((item) => ({
      quantity: Number(item.quantity),

      price_data: {
        currency: "ZAR",

      unit_amount: Math.round(Number(item.finalUnitPrice) * 100),

        product_data: {
          name: item.productName,
        },
      },
    })),

    metadata: {
      orderID: String(orderID),
      userID: String(orderUserID),
    },

    payment_intent_data: {
      metadata: {
        orderID: String(orderID),
      },
    },

    success_url: `${process.env.NEXT_PUBLIC_URL}/success`,
    cancel_url: `${process.env.NEXT_PUBLIC_URL}/cancelled`,
  }, { idempotencyKey: `kickflow-order-${orderID}` });

  return session;
};
