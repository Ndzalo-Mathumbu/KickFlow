import { NextResponse } from "next/server";
import { getSafeServerSession } from "@/app/_lib/auth";
import { prisma, syncListingStockStatus } from "@/app/_lib/data-service";

// Handles transactional inventory stock updates:
// - action: "order_decrement" (decrement when an order is placed/received by seller)
// - action: "complete_return" (increment when a return is marked completed)
// - action: "restock" (increment when seller uploads/restocks units)
export async function POST(request) {
  try {
    const session = await getSafeServerSession();
    const userId = Number(session?.user?.id);
    if (!Number.isInteger(userId)) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true },
    });
    if (!user) {
      return NextResponse.json({ error: "Account not found." }, { status: 401 });
    }

    const payload = await request.json();
    const action = String(payload?.action ?? "").trim();

    if (action === "order_decrement") {
      const inventoryId = Number(payload?.inventoryId);
      const quantity = Number(payload?.quantity);
      if (!Number.isSafeInteger(inventoryId) || inventoryId <= 0 || !Number.isInteger(quantity) || quantity <= 0) {
        return NextResponse.json({ error: "Valid inventoryId and positive integer quantity are required." }, { status: 400 });
      }

      const result = await prisma.$transaction(async (tx) => {
        const existing = await tx.inventory.findUnique({
          where: { id: inventoryId },
          include: {
            listingColorway: {
              include: { listing: { include: { seller: { select: { userId: true } } } } },
            },
          },
        });
        if (!existing) throw new Error("NOT_FOUND:Inventory record not found.");
        if (user.role !== "ADMIN" && existing.listingColorway.listing.seller.userId !== userId) {
          throw new Error("FORBIDDEN:Only the listing seller or an administrator can adjust this inventory.");
        }

        const decremented = await tx.inventory.updateMany({
          where: { id: inventoryId, quantity: { gte: quantity } },
          data: { quantity: { decrement: quantity } },
        });
        if (decremented.count !== 1) {
          throw new Error("CONFLICT:Insufficient stock available for decrement.");
        }

        const updated = await tx.inventory.findUnique({ where: { id: inventoryId } });
        const listing = await syncListingStockStatus(tx, existing.listingColorway.listingId);
        return { inventoryId: updated.id, quantity: updated.quantity, listingStatus: listing?.status ?? null };
      }, { isolationLevel: "Serializable" });

      return NextResponse.json({ ok: true, ...result });
    }

    if (action === "complete_return") {
      const returnRequestId = Number(payload?.returnRequestId);
      if (!Number.isSafeInteger(returnRequestId) || returnRequestId <= 0) {
        return NextResponse.json({ error: "A valid returnRequestId is required." }, { status: 400 });
      }

      const result = await prisma.$transaction(async (tx) => {
        const returnRequest = await tx.returnRequest.findUnique({
          where: { id: returnRequestId },
          include: {
            orderItem: {
              include: {
                sellerOrder: { include: { seller: { select: { userId: true } } } },
              },
            },
          },
        });
        if (!returnRequest) throw new Error("NOT_FOUND:Return request not found.");
        if (user.role !== "ADMIN" && returnRequest.orderItem.sellerOrder.seller.userId !== userId) {
          throw new Error("FORBIDDEN:Only the listing seller or an administrator can complete this return.");
        }

        const updatedReturn = await tx.returnRequest.updateMany({
          where: { id: returnRequestId, status: { notIn: ["COMPLETED", "REJECTED"] } },
          data: { status: "COMPLETED", completedAt: new Date() },
        });
        if (updatedReturn.count !== 1) {
          throw new Error("CONFLICT:Return request has already been completed or rejected.");
        }

        const inventory = await tx.inventory.update({
          where: { id: returnRequest.orderItem.inventoryId },
          data: { quantity: { increment: returnRequest.quantity } },
        });
        const listing = await syncListingStockStatus(tx, returnRequest.orderItem.listingId);
        return {
          returnRequestId,
          inventoryId: inventory.id,
          quantity: inventory.quantity,
          listingStatus: listing?.status ?? null,
        };
      }, { isolationLevel: "Serializable" });

      return NextResponse.json({ ok: true, ...result });
    }

    if (action === "restock") {
      const inventoryId = Number(payload?.inventoryId);
      const listingColorwayId = Number(payload?.listingColorwayId);
      const size = Number(payload?.size);
      const quantityDelta = Number(payload?.quantityDelta ?? payload?.quantity);
      if (!Number.isInteger(quantityDelta) || quantityDelta <= 0) {
        return NextResponse.json({ error: "Restock quantity must be a positive integer." }, { status: 400 });
      }

      const result = await prisma.$transaction(async (tx) => {
        let listingId = null;
        let updated = null;

        if (Number.isSafeInteger(inventoryId) && inventoryId > 0) {
          const existing = await tx.inventory.findUnique({
            where: { id: inventoryId },
            include: {
              listingColorway: {
                include: { listing: { include: { seller: { select: { userId: true } } } } },
              },
            },
          });
          if (!existing) throw new Error("NOT_FOUND:Inventory record not found.");
          if (user.role !== "ADMIN" && existing.listingColorway.listing.seller.userId !== userId) {
            throw new Error("FORBIDDEN:Only the listing seller or an administrator can restock this listing.");
          }
          listingId = existing.listingColorway.listingId;
          updated = await tx.inventory.update({
            where: { id: inventoryId },
            data: { quantity: { increment: quantityDelta } },
          });
        } else if (Number.isSafeInteger(listingColorwayId) && listingColorwayId > 0 && Number.isFinite(size) && size > 0) {
          const lc = await tx.listingColorway.findUnique({
            where: { id: listingColorwayId },
            include: { listing: { include: { seller: { select: { userId: true } } } } },
          });
          if (!lc) throw new Error("NOT_FOUND:Listing colorway not found.");
          if (user.role !== "ADMIN" && lc.listing.seller.userId !== userId) {
            throw new Error("FORBIDDEN:Only the listing seller or an administrator can restock this listing.");
          }
          listingId = lc.listingId;
          updated = await tx.inventory.upsert({
            where: { listingColorwayId_size: { listingColorwayId, size } },
            update: { quantity: { increment: quantityDelta } },
            create: { listingColorwayId, size, quantity: quantityDelta },
          });
        } else {
          throw new Error("BAD_REQUEST:Provide inventoryId or listingColorwayId + size.");
        }

        const listing = await syncListingStockStatus(tx, listingId);
        return {
          inventoryId: updated.id,
          size: Number(updated.size),
          quantity: updated.quantity,
          listingStatus: listing?.status ?? null,
        };
      }, { isolationLevel: "Serializable" });

      return NextResponse.json({ ok: true, ...result });
    }

    return NextResponse.json(
      { error: "Unsupported action. Use 'order_decrement', 'complete_return', or 'restock'." },
      { status: 400 },
    );
  } catch (error) {
    const message = String(error?.message ?? "Inventory update failed.");
    if (message.startsWith("NOT_FOUND:")) {
      return NextResponse.json({ error: message.slice("NOT_FOUND:".length) }, { status: 404 });
    }
    if (message.startsWith("FORBIDDEN:")) {
      return NextResponse.json({ error: message.slice("FORBIDDEN:".length) }, { status: 403 });
    }
    if (message.startsWith("CONFLICT:")) {
      return NextResponse.json({ error: message.slice("CONFLICT:".length) }, { status: 409 });
    }
    if (message.startsWith("BAD_REQUEST:")) {
      return NextResponse.json({ error: message.slice("BAD_REQUEST:".length) }, { status: 400 });
    }
    console.error("Inventory lifecycle error:", error);
    return NextResponse.json({ error: "Unable to process inventory update." }, { status: 500 });
  }
}
