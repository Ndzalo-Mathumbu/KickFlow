import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getSafeServerSession } from "@/app/_lib/auth";
import { prisma } from "@/app/_lib/data-service";

export const runtime = "nodejs";

const VISITOR_COOKIE_NAME = "kf_vid";
const DEDUPE_WINDOW_MS = 30 * 60 * 1000; // 30 minutes per viewer + product
const RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000; // 5 minutes
const RATE_LIMIT_MAX_VIEWS = 40;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BOT_UA_RE =
  /bot|crawl|spider|slurp|mediapartners|facebookexternalhit|whatsapp|headless|phantom|puppeteer|playwright|curl|wget|python-requests|scrapy|lighthouse|pingdom|uptime/i;

function hashViewerToken(rawToken) {
  const secret =
    process.env.TRENDING_VIEW_SECRET ||
    process.env.AUTH_SESSION_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    "kickflow-trending-view-v1";
  return crypto.createHmac("sha256", secret).update(String(rawToken)).digest("hex").slice(0, 48);
}

function extractClientIp(request) {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

function isSameOriginAllowed(request) {
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite && fetchSite === "cross-site") return false;
  const origin = request.headers.get("origin");
  if (origin) {
    try {
      const originHost = new URL(origin).host;
      const requestHost = request.headers.get("host");
      if (requestHost && originHost !== requestHost) return false;
    } catch {
      return false;
    }
  }
  return true;
}

export async function POST(request) {
  try {
    if (!isSameOriginAllowed(request)) {
      return NextResponse.json({ recorded: false, error: "Forbidden origin" }, { status: 403 });
    }

    const userAgent = request.headers.get("user-agent") || "";
    if (!userAgent || BOT_UA_RE.test(userAgent)) {
      return NextResponse.json({ recorded: false, ignored: true }, { status: 200 });
    }

    let payload;
    try {
      payload = await request.json();
    } catch {
      return NextResponse.json({ recorded: false, error: "Invalid JSON body" }, { status: 400 });
    }

    const rawProductId = Number(payload?.productId);
    const rawListingId = Number(payload?.listingId);

    let productId = null;
    if (Number.isSafeInteger(rawProductId) && rawProductId > 0) {
      const product = await prisma.product.findUnique({
        where: { id: rawProductId },
        select: { id: true },
      });
      productId = product?.id ?? null;
    } else if (Number.isSafeInteger(rawListingId) && rawListingId > 0) {
      const listing = await prisma.listing.findUnique({
        where: { id: rawListingId },
        select: { productId: true },
      });
      productId = listing?.productId ?? null;
    }

    if (!productId) {
      return NextResponse.json({ recorded: false, error: "Product not found" }, { status: 404 });
    }

    const session = await getSafeServerSession();
    const parsedUserId = Number(session?.user?.id);
    const userId =
      Number.isSafeInteger(parsedUserId) && parsedUserId > 0 ? parsedUserId : null;

    const cookieStore = await cookies();
    const existingVisitorId = cookieStore.get(VISITOR_COOKIE_NAME)?.value ?? "";
    const hasValidVisitorCookie = UUID_RE.test(existingVisitorId);
    const visitorIdToSet = !userId && !hasValidVisitorCookie ? crypto.randomUUID() : null;

    const clientIp = extractClientIp(request);
    const uaFingerprint = userAgent.slice(0, 120);
    const networkKey = hashViewerToken(`net:${clientIp}|${uaFingerprint}`);

    let viewerKey;
    if (userId) {
      viewerKey = hashViewerToken(`user:${userId}`);
    } else if (hasValidVisitorCookie) {
      viewerKey = hashViewerToken(`vid:${existingVisitorId}`);
    } else {
      viewerKey = networkKey;
    }

    const keysToCheck = viewerKey === networkKey ? [viewerKey] : [viewerKey, networkKey];
    const now = new Date();
    const dedupeSince = new Date(now.getTime() - DEDUPE_WINDOW_MS);
    const rateWindowSince = new Date(now.getTime() - RATE_LIMIT_WINDOW_MS);

    const buildResponse = (body, status = 200) => {
      const response = NextResponse.json(body, {
        status,
        headers: { "Cache-Control": "no-store" },
      });
      if (visitorIdToSet) {
        response.cookies.set(VISITOR_COOKIE_NAME, visitorIdToSet, {
          httpOnly: true,
          sameSite: "lax",
          secure: process.env.NODE_ENV === "production",
          maxAge: 60 * 60 * 24 * 30,
          path: "/",
        });
      }
      return response;
    };

    const existingRecentView = await prisma.productView.findFirst({
      where: {
        productId,
        viewerKey: { in: keysToCheck },
        createdAt: { gte: dedupeSince },
      },
      select: { id: true },
    });

    if (existingRecentView) {
      return buildResponse({ recorded: false, deduplicated: true }, 200);
    }

    const recentBurstCount = await prisma.productView.count({
      where: {
        viewerKey: { in: keysToCheck },
        createdAt: { gte: rateWindowSince },
      },
    });

    if (recentBurstCount >= RATE_LIMIT_MAX_VIEWS) {
      return buildResponse({ recorded: false, rateLimited: true }, 429);
    }

    await prisma.productView.create({
      data: {
        productId,
        userId,
        viewerKey,
      },
      select: { id: true },
    });

    return buildResponse({ recorded: true }, 201);
  } catch (error) {
    console.error("Failed to record product view:", error);
    return NextResponse.json({ recorded: false, error: "Unable to record view" }, { status: 500 });
  }
}
