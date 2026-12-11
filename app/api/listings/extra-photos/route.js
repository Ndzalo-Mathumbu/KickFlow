import { NextResponse } from "next/server";
import { getSafeServerSession } from "@/app/_lib/auth";
import { isValidMediaUrl, MAX_EXTRA_PHOTOS, prisma } from "@/app/_lib/data-service";

// Enforces a strict maximum of 4 extra photos (ListingAdditionalImage) per listing.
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
    const listingId = Number(payload?.listingId);
    const photos = Array.isArray(payload?.photos) ? payload.photos : [];

    if (!Number.isSafeInteger(listingId) || listingId <= 0) {
      return NextResponse.json({ error: "A valid listingId is required." }, { status: 400 });
    }
    if (photos.length === 0) {
      return NextResponse.json({ error: "Provide at least one extra photo." }, { status: 400 });
    }
    if (photos.length > MAX_EXTRA_PHOTOS) {
      return NextResponse.json(
        { error: `A maximum of ${MAX_EXTRA_PHOTOS} extra photos is allowed per listing.` },
        { status: 400 },
      );
    }

    const normalizedPhotos = photos.map((photo) => ({
      url: String(photo?.url ?? "").trim(),
      altText: typeof photo?.altText === "string" && photo.altText.trim() ? photo.altText.trim() : null,
    }));
    if (normalizedPhotos.some((photo) => !isValidMediaUrl(photo.url))) {
      return NextResponse.json({ error: "Every extra photo must have a valid image URL." }, { status: 400 });
    }

    const created = await prisma.$transaction(async (tx) => {
      const listing = await tx.listing.findUnique({
        where: { id: listingId },
        include: {
          seller: { select: { userId: true } },
          additionalImages: { orderBy: { sortOrder: "asc" } },
        },
      });
      if (!listing) throw new Error("NOT_FOUND:Listing not found.");
      if (user.role !== "ADMIN" && listing.seller.userId !== userId) {
        throw new Error("FORBIDDEN:Only the listing seller or an administrator can upload extra photos.");
      }

      const existingCount = listing.additionalImages.length;
      if (existingCount + normalizedPhotos.length > MAX_EXTRA_PHOTOS) {
        const remaining = Math.max(0, MAX_EXTRA_PHOTOS - existingCount);
        throw new Error(
          `LIMIT:Maximum of ${MAX_EXTRA_PHOTOS} extra photos allowed per listing (${remaining} remaining).`,
        );
      }

      const inserted = [];
      for (let index = 0; index < normalizedPhotos.length; index += 1) {
        const row = await tx.listingAdditionalImage.create({
          data: {
            listingId,
            storageKey: `kickflow/listings/${listingId}/extra/${Date.now()}-${crypto.randomUUID()}`,
            url: normalizedPhotos[index].url,
            altText: normalizedPhotos[index].altText,
            sortOrder: existingCount + index,
          },
        });
        inserted.push({ id: row.id, url: row.url, altText: row.altText, sortOrder: row.sortOrder });
      }
      return inserted;
    }, { isolationLevel: "Serializable" });

    return NextResponse.json({ ok: true, listingId, maxExtraPhotos: MAX_EXTRA_PHOTOS, photos: created });
  } catch (error) {
    const message = String(error?.message ?? "Unable to upload extra photos.");
    if (message.startsWith("NOT_FOUND:")) {
      return NextResponse.json({ error: message.slice("NOT_FOUND:".length) }, { status: 404 });
    }
    if (message.startsWith("FORBIDDEN:")) {
      return NextResponse.json({ error: message.slice("FORBIDDEN:".length) }, { status: 403 });
    }
    if (message.startsWith("LIMIT:")) {
      return NextResponse.json({ error: message.slice("LIMIT:".length) }, { status: 400 });
    }
    console.error("Extra photo upload error:", error);
    return NextResponse.json({ error: "Unable to upload extra photos." }, { status: 500 });
  }
}
