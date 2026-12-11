import { prisma, syncListingStockStatus } from "../../../_lib/data-service";
import { getStripeClient } from "../../../_lib/stripe";

export const runtime = "nodejs";

// Verifies Stripe events and atomically records payment status, order status, allocations, and cart cleanup by provider session ID.
export async function POST(req) {
  const body = await req.text();
  const sig = req.headers.get("stripe-signature");
  let event;

  try {
    const stripe = getStripeClient();
    event = stripe.webhooks.constructEvent(body, sig, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (error) {
    console.error("Stripe webhook signature verification failed:", error);
    return new Response("Invalid webhook signature", { status: 400 });
  }

  try {
    if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
      const session = event.data.object;
      if (session.payment_status !== "paid") return new Response("Payment is not complete", { status: 200 });
      const orderID = Number(session.metadata?.orderID);
      const userID = Number(session.metadata?.userID);
      if (!Number.isSafeInteger(orderID) || !Number.isSafeInteger(userID)) {
        return new Response("Missing order metadata", { status: 400 });
      }

      await prisma.$transaction(async (tx) => {
        const payment = await tx.payment.findFirst({
          where: { providerPaymentId: session.id, orderId: orderID, order: { userID } },
          include: { allocations: true },
        });
        if (!payment) throw new Error("No pending payment matches this verified Stripe session.");
        if (payment.status === "SUCCEEDED") return;
        if (payment.status !== "PENDING") throw new Error("Stripe payment is not pending.");
        if (session.amount_total !== Math.round(Number(payment.amount) * 100) || session.currency?.toUpperCase() !== payment.currency) {
          throw new Error("Verified Stripe amount does not match the stored order payment.");
        }
        await tx.payment.update({ where: { id: payment.id }, data: { status: "SUCCEEDED", paidAt: new Date() } });
        await tx.order.update({ where: { id: orderID }, data: { status: "PAID" } });
        await tx.sellerOrder.updateMany({ where: { orderId: orderID, status: "PENDING" }, data: { status: "PAID" } });
        const cart = await tx.cart.findUnique({ where: { userID }, select: { id: true } });
        if (cart) await tx.cartItems.deleteMany({ where: { cartID: cart.id } });
      });
    }

    if (event.type === "checkout.session.expired") {
      const session = event.data.object;
      const orderID = Number(session.metadata?.orderID);
      if (Number.isSafeInteger(orderID)) {
        await prisma.$transaction(async (tx) => {
          const payment = await tx.payment.findFirst({ where: { providerPaymentId: session.id, orderId: orderID } });
          if (!payment || payment.status !== "PENDING") return;
          await tx.payment.update({ where: { id: payment.id }, data: { status: "CANCELLED" } });
          const order = await tx.order.findUnique({ where: { id: orderID }, include: { sellerOrders: { include: { items: true } } } });
          if (!order || order.status !== "PENDING") return;
          const affectedListingIds = new Set();
          for (const sellerOrder of order.sellerOrders) {
            for (const item of sellerOrder.items) {
              await tx.inventory.update({ where: { id: item.inventoryId }, data: { quantity: { increment: item.quantity } } });
              affectedListingIds.add(item.listingId);
            }
          }
          for (const listingId of affectedListingIds) {
            await syncListingStockStatus(tx, listingId);
          }
          await tx.sellerOrder.updateMany({ where: { orderId: orderID, status: "PENDING" }, data: { status: "CANCELLED" } });
          await tx.order.update({ where: { id: orderID }, data: { status: "CANCELLED" } });
        });
      }
    }
  } catch (error) {
    console.error("Stripe webhook processing failed:", error);
    return new Response("Webhook processing failed", { status: 500 });
  }

  return new Response("OK", { status: 200 });
}
