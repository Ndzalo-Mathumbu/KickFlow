import "dotenv/config";
import bcrypt from "bcryptjs";
import {
  BoostStatus,
  CouponDiscountType,
  CouponStatus,
  DisputeStatus,
  EmailVerified,
  ListingImageType,
  ListingStatus,
  NotificationType,
  OrderStatus,
  PaymentStatus,
  PayoutSpeed,
  PayoutStatus,
  PrismaClient,
  ProductRequestStatus,
  RefundStatus,
  ReturnStatus,
  Role,
  SellerStatus,
  ShipmentStatus,
  ShipmentType,
  SubscriptionStatus,
  VerificationStatus,
} from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import {
  COMPETING_SELLER_LISTINGS,
  SUPPLIED_SNEAKERS,
} from "./seed-data/sneakers.mjs";
import {
  COMPETING_CATALOGUE_MODEL_LISTINGS,
  DEFAULT_UK_SIZES,
  SUPPLIED_CATALOGUE_MODELS,
} from "./seed-data/catalogue-models.mjs";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

// Development-only password for all synthetic seed accounts (hashed with bcryptjs to match app/_lib/auth.js).
const DEV_SYNTHETIC_PASSWORD = "KickFlowDev!2026";
const NOW = new Date("2026-12-10T18:00:00.000Z");

function daysOffset(days) {
  return new Date(NOW.getTime() + days * 24 * 60 * 60 * 1000);
}

function toCents(amount) {
  return Math.round(Number(amount) * 100);
}

function fromCents(cents) {
  return Number((cents / 100).toFixed(2));
}

function calcPercentCents(baseCents, percent) {
  return Math.round((baseCents * Number(percent)) / 100);
}

// Distributes supplied total stock across sizes so the sum matches totalStock exactly and no size is negative.
function distributeInventory(sizes, totalStock) {
  const count = sizes.length;
  const base = Math.floor(totalStock / count);
  let remainder = totalStock % count;
  const quantities = new Array(count).fill(base);

  const mid = Math.floor(count / 2);
  const order = [];
  for (let offset = 0; offset < count; offset += 1) {
    const right = mid + offset;
    const left = mid - offset;
    if (right < count && !order.includes(right)) order.push(right);
    if (left >= 0 && !order.includes(left)) order.push(left);
  }

  for (const idx of order) {
    if (remainder <= 0) break;
    quantities[idx] += 1;
    remainder -= 1;
  }

  return sizes.map((size, idx) => ({ size, quantity: quantities[idx] }));
}

function formatAddressSnapshot(name, addr) {
  return `${name}, ${addr.street}, ${addr.city}, ${addr.postalCode}, ${addr.country}`;
}

function formatSellerCollectionSnapshot(seller) {
  return `${seller.storeName}, ${seller.streetAddress ?? seller.city}, ${seller.city}, ${seller.province}, ${seller.country}`;
}

// Removes ONLY the two temporary stub accounts from the earlier 3-shoe smoke seed if present.
// Preserves all real developer users (e.g. ndzaloken25@gmail.com) and catalogue Products untouched.
async function cleanupPreviousMinimalStubSeed() {
  const stubEmails = ["store@kickflow.co.za", "reviews@kickflow.co.za"];
  const stubUsers = await prisma.user.findMany({
    where: { email: { in: stubEmails } },
    select: { id: true, email: true },
  });
  if (!stubUsers.length) return;

  const stubUserIds = stubUsers.map((u) => u.id);
  const stubSellers = await prisma.seller.findMany({
    where: { userId: { in: stubUserIds } },
    select: { id: true },
  });
  const stubSellerIds = stubSellers.map((s) => s.id);

  await prisma.$transaction(
    async (tx) => {
      const stubOrders = await tx.order.findMany({
        where: { userID: { in: stubUserIds } },
        select: { id: true },
      });
      const stubOrderIds = stubOrders.map((o) => o.id);

      const stubSellerOrders = await tx.sellerOrder.findMany({
        where: {
          OR: [
            { orderId: { in: stubOrderIds } },
            { sellerId: { in: stubSellerIds } },
          ],
        },
        select: { id: true },
      });
      const stubSellerOrderIds = stubSellerOrders.map((so) => so.id);

      const stubOrderItems = await tx.orderItems.findMany({
        where: { sellerOrderId: { in: stubSellerOrderIds } },
        select: { id: true },
      });
      const stubOrderItemIds = stubOrderItems.map((oi) => oi.id);

      if (stubOrderItemIds.length) {
        await tx.productReview.deleteMany({
          where: { orderItemId: { in: stubOrderItemIds } },
        });
        await tx.sellerReview.deleteMany({
          where: { orderItemId: { in: stubOrderItemIds } },
        });
        await tx.orderItems.deleteMany({
          where: { id: { in: stubOrderItemIds } },
        });
      }
      if (stubSellerOrderIds.length) {
        await tx.sellerOrder.deleteMany({
          where: { id: { in: stubSellerOrderIds } },
        });
      }
      if (stubOrderIds.length) {
        await tx.order.deleteMany({ where: { id: { in: stubOrderIds } } });
      }
      await tx.address.deleteMany({ where: { userID: { in: stubUserIds } } });

      if (stubSellerIds.length) {
        const stubListings = await tx.listing.findMany({
          where: { sellerId: { in: stubSellerIds } },
          select: { id: true },
        });
        const stubListingIds = stubListings.map((l) => l.id);

        if (stubListingIds.length) {
          const stubLCs = await tx.listingColorway.findMany({
            where: { listingId: { in: stubListingIds } },
            select: { id: true },
          });
          const stubLCIds = stubLCs.map((lc) => lc.id);
          if (stubLCIds.length) {
            await tx.listingImage.deleteMany({
              where: { listingColorwayId: { in: stubLCIds } },
            });
            await tx.inventory.deleteMany({
              where: { listingColorwayId: { in: stubLCIds } },
            });
            await tx.listingColorway.deleteMany({
              where: { id: { in: stubLCIds } },
            });
          }
          await tx.listing.deleteMany({
            where: { id: { in: stubListingIds } },
          });
        }

        await tx.seller.deleteMany({ where: { id: { in: stubSellerIds } } });
      }

      await tx.user.deleteMany({ where: { id: { in: stubUserIds } } });
    },
    { timeout: 30000 },
  );
}

async function seedSellerPlans() {
  const planConfigs = [
    {
      code: "STARTER",
      name: "Starter",
      monthlyPrice: 0,
      commissionRate: 12.0,
      maxActiveListings: 15,
      payoutSpeed: PayoutSpeed.STANDARD,
      basicAIListingTools: true,
      automaticPriceDropAlerts: false,
      customMiniStorefront: false,
      promoCodeTools: false,
      priorityFeedPlacement: false,
      fullKickFlowIntelligence: false,
      topTierSearchPriority: false,
      featuredPlacement: false,
      advancedBundleDiscounts: false,
      deepFinancialAnalytics: false,
    },
    {
      code: "GROWTH",
      name: "Growth",
      monthlyPrice: 499,
      commissionRate: 8.5,
      maxActiveListings: 75,
      payoutSpeed: PayoutSpeed.NEXT_DAY,
      basicAIListingTools: true,
      automaticPriceDropAlerts: true,
      customMiniStorefront: true,
      promoCodeTools: true,
      priorityFeedPlacement: true,
      fullKickFlowIntelligence: false,
      topTierSearchPriority: false,
      featuredPlacement: false,
      advancedBundleDiscounts: false,
      deepFinancialAnalytics: false,
    },
    {
      code: "PRO",
      name: "Pro Vault",
      monthlyPrice: 1299,
      commissionRate: 6.0,
      maxActiveListings: null,
      payoutSpeed: PayoutSpeed.SAME_DAY,
      basicAIListingTools: true,
      automaticPriceDropAlerts: true,
      customMiniStorefront: true,
      promoCodeTools: true,
      priorityFeedPlacement: true,
      fullKickFlowIntelligence: true,
      topTierSearchPriority: true,
      featuredPlacement: true,
      advancedBundleDiscounts: true,
      deepFinancialAnalytics: true,
    },
  ];

  const plansByCode = {};
  const plans = await Promise.all(
    planConfigs.map((plan) =>
      prisma.sellerPlan.upsert({
        where: { code: plan.code },
        update: plan,
        create: plan,
      }),
    ),
  );
  for (const plan of plans) {
    plansByCode[plan.code] = plan;
  }
  return plansByCode;
}

async function seedUsersSellersAndSubscriptions(passwordHash, plansByCode) {
  // 1. Admin account
  const adminUser = await prisma.user.upsert({
    where: { email: "admin@kickflow-dev.example.com" },
    update: {
      name: "Thabo Mokoena",
      role: Role.ADMIN,
      emailVerified: EmailVerified.TRUE,
    },
    create: {
      name: "Thabo Mokoena",
      email: "admin@kickflow-dev.example.com",
      password: passwordHash,
      role: Role.ADMIN,
      emailVerified: EmailVerified.TRUE,
      welcomeMessage: "KickFlow marketplace administrator account.",
    },
  });

  // 2. Five realistic South African seller accounts & storefronts
  const sellerSpecs = [
    {
      user: {
        name: "Sipho Ndlovu",
        email: "sipho.ndlovu@sole-district.example.com",
      },
      seller: {
        storeName: "Sole District",
        storeSlug: "sole-district",
        businessEmail: "orders@sole-district.example.com",
        sellingPolicy:
          "All pairs are 100% authentic, deadstock, and double-boxed before dispatch from Sandton. Unworn returns in original box accepted within 14 days of delivery.",
        businessDescription:
          "Johannesburg sneaker boutique specialising in Nike Air Max, Air Force 1, and curated retro runner releases across South Africa.",
        businessType: "Boutique Retailer",
        country: "South Africa",
        province: "Gauteng",
        city: "Johannesburg",
        streetAddress: "88 Rivonia Road, Sandton",
        locationType: "Retail Storefront",
        website: "https://sole-district.example.com",
        status: SellerStatus.ACTIVE,
        verificationStatus: VerificationStatus.VERIFIED,
      },
      planCode: "PRO",
    },
    {
      user: {
        name: "Naledi Dlamini",
        email: "naledi.dlamini@cape-kicks.example.com",
      },
      seller: {
        storeName: "Cape Kicks Collective",
        storeSlug: "cape-kicks-collective",
        businessEmail: "support@cape-kicks.example.com",
        sellingPolicy:
          "Every sneaker undergoes a multi-point authenticity check in Cape Town. Returns accepted within 10 business days if unworn with tags attached.",
        businessDescription:
          "Woodstock-based sneaker collective curating Nike Shox silhouettes, technical AF1 editions, and hard-to-find coastal streetwear drops.",
        businessType: "Curated Marketplace Store",
        country: "South Africa",
        province: "Western Cape",
        city: "Cape Town",
        streetAddress: "142 Albert Road, Woodstock",
        locationType: "Showroom & Studio",
        website: "https://cape-kicks.example.com",
        status: SellerStatus.ACTIVE,
        verificationStatus: VerificationStatus.VERIFIED,
      },
      planCode: "GROWTH",
    },
    {
      user: {
        name: "Kagiso Molefe",
        email: "kagiso.molefe@durban-sole.example.com",
      },
      seller: {
        storeName: "Durban Sole Exchange",
        storeSlug: "durban-sole-exchange",
        businessEmail: "hello@durban-sole.example.com",
        sellingPolicy:
          "Dispatched from Umhlanga within 24 hours on business days. Size exchanges and unworn returns accepted within 14 days.",
        businessDescription:
          "KwaZulu-Natal's home for Converse Chuck Taylor All Stars, vintage Chuck 70 canvas editions, and everyday coastal street footwear.",
        businessType: "Footwear Retailer",
        country: "South Africa",
        province: "KwaZulu-Natal",
        city: "Durban",
        streetAddress: "18 Chartwell Drive, Umhlanga",
        locationType: "Retail Storefront",
        website: "https://durban-sole.example.com",
        status: SellerStatus.ACTIVE,
        verificationStatus: VerificationStatus.VERIFIED,
      },
      planCode: "GROWTH",
    },
    {
      user: {
        name: "Zanele Khumalo",
        email: "zanele.khumalo@pretoria-vault.example.com",
      },
      seller: {
        storeName: "Pretoria Trail & Vault",
        storeSlug: "pretoria-trail-vault",
        businessEmail: "care@pretoria-vault.example.com",
        sellingPolicy:
          "Authorised outdoor and heritage footwear stockist in Pretoria. Unworn pairs with intact sole stickers eligible for return within 14 days.",
        businessDescription:
          "Pretoria footwear vault specialising in Timberland waterproof nubuck boots, smart-casual loafers, and eco-built GreenStride trail sneakers.",
        businessType: "Specialty Retailer",
        country: "South Africa",
        province: "Gauteng",
        city: "Pretoria",
        streetAddress: "245 Atterbury Road, Menlyn",
        locationType: "Retail Storefront",
        website: "https://pretoria-vault.example.com",
        status: SellerStatus.ACTIVE,
        verificationStatus: VerificationStatus.VERIFIED,
      },
      planCode: "PRO",
    },
    {
      user: {
        name: "Bongani Sithole",
        email: "bongani.sithole@jozi-heat.example.com",
      },
      seller: {
        storeName: "Jozi Heat Supply",
        storeSlug: "jozi-heat-supply",
        businessEmail: "sales@jozi-heat.example.com",
        sellingPolicy:
          "All items ship insured from Rosebank with tracking. Unworn returns accepted within 7 days of delivery.",
        businessDescription:
          "Independent Johannesburg sneaker reseller sourcing high-demand Nike, Timberland, and Converse colourways at competitive local prices.",
        businessType: "Independent Reseller",
        country: "South Africa",
        province: "Gauteng",
        city: "Johannesburg",
        streetAddress: "50 Bath Avenue, Rosebank",
        locationType: "Fulfilment Studio",
        website: "https://jozi-heat.example.com",
        status: SellerStatus.ACTIVE,
        verificationStatus: VerificationStatus.PENDING,
      },
      planCode: "STARTER",
    },
  ];

  const sellersBySlug = {};
  const sellerUsersBySlug = {};
  const sellerCommissionBySlug = {};

  for (const spec of sellerSpecs) {
    const user = await prisma.user.upsert({
      where: { email: spec.user.email },
      update: { name: spec.user.name, emailVerified: EmailVerified.TRUE },
      create: {
        name: spec.user.name,
        email: spec.user.email,
        password: passwordHash,
        role: Role.USER,
        emailVerified: EmailVerified.TRUE,
        welcomeMessage: `Welcome to KickFlow, ${spec.user.name}!`,
      },
    });

    const seller = await prisma.seller.upsert({
      where: { storeSlug: spec.seller.storeSlug },
      update: {
        storeName: spec.seller.storeName,
        businessEmail: spec.seller.businessEmail,
        sellingPolicy: spec.seller.sellingPolicy,
        businessDescription: spec.seller.businessDescription,
        businessType: spec.seller.businessType,
        country: spec.seller.country,
        province: spec.seller.province,
        city: spec.seller.city,
        streetAddress: spec.seller.streetAddress,
        locationType: spec.seller.locationType,
        website: spec.seller.website,
        status: spec.seller.status,
        verificationStatus: spec.seller.verificationStatus,
      },
      create: {
        userId: user.id,
        ...spec.seller,
        acceptedTermsAt: daysOffset(-60),
        acceptedTermsVersion: "2026.1",
      },
    });

    const plan = plansByCode[spec.planCode];
    let subscription = await prisma.sellerSubscription.findFirst({
      where: {
        sellerId: seller.id,
        planId: plan.id,
        status: SubscriptionStatus.ACTIVE,
      },
    });
    if (!subscription) {
      subscription = await prisma.sellerSubscription.create({
        data: {
          sellerId: seller.id,
          planId: plan.id,
          status: SubscriptionStatus.ACTIVE,
          startsAt: daysOffset(-45),
          nextBillingAt: daysOffset(15),
        },
      });
    }

    if (Number(plan.monthlyPrice) > 0) {
      const subIdempotencyKey = `seed-subpay-${seller.storeSlug}-${plan.code.toLowerCase()}-202611`;
      await prisma.subscriptionPayment.upsert({
        where: { idempotencyKey: subIdempotencyKey },
        update: {},
        create: {
          sellerSubscriptionId: subscription.id,
          amount: plan.monthlyPrice,
          currency: "ZAR",
          provider: "dev-payfast-sandbox",
          providerPaymentId: `pf_sub_dev_${seller.storeSlug}_202611`,
          idempotencyKey: subIdempotencyKey,
          status: PaymentStatus.SUCCEEDED,
          paidAt: daysOffset(-15),
        },
      });
    }

    sellersBySlug[seller.storeSlug] = seller;
    sellerUsersBySlug[seller.storeSlug] = user;
    sellerCommissionBySlug[seller.storeSlug] = Number(plan.commissionRate);
  }

  // 3. Six realistic South African buyer accounts & geographically consistent addresses
  const buyerSpecs = [
    {
      key: "lerato",
      name: "Lerato Maseko",
      email: "lerato.maseko@example.com",
      addresses: [
        {
          street: "14 Alice Lane, Sandton",
          city: "Johannesburg",
          postalCode: 2196,
          country: "South Africa",
        },
        {
          street: "22 Cradock Avenue, Rosebank",
          city: "Johannesburg",
          postalCode: 2196,
          country: "South Africa",
        },
      ],
    },
    {
      key: "mpho",
      name: "Mpho Radebe",
      email: "mpho.radebe@example.com",
      addresses: [
        {
          street: "109 Main Road, Sea Point",
          city: "Cape Town",
          postalCode: 8005,
          country: "South Africa",
        },
      ],
    },
    {
      key: "ayesha",
      name: "Ayesha Patel",
      email: "ayesha.patel@example.com",
      addresses: [
        {
          street: "74 Florida Road, Morningside",
          city: "Durban",
          postalCode: 4001,
          country: "South Africa",
        },
      ],
    },
    {
      key: "pieter",
      name: "Pieter van der Merwe",
      email: "pieter.vandermerwe@example.com",
      addresses: [
        {
          street: "310 Justice Mahomed Street, Brooklyn",
          city: "Pretoria",
          postalCode: 181,
          country: "South Africa",
        },
      ],
    },
    {
      key: "nomfundo",
      name: "Nomfundo Zulu",
      email: "nomfundo.zulu@example.com",
      addresses: [
        {
          street: "19 Magwa Crescent, Waterfall City, Midrand",
          city: "Johannesburg",
          postalCode: 1685,
          country: "South Africa",
        },
        {
          street: "601 Lever Road, Noordwyk, Midrand",
          city: "Johannesburg",
          postalCode: 1685,
          country: "South Africa",
        },
      ],
    },
    {
      key: "devon",
      name: "Devon Abrahams",
      email: "devon.abrahams@example.com",
      addresses: [
        {
          street: "42 Dreyer Street, Claremont",
          city: "Cape Town",
          postalCode: 7708,
          country: "South Africa",
        },
      ],
    },
  ];

  const buyersByKey = {};
  for (const spec of buyerSpecs) {
    const user = await prisma.user.upsert({
      where: { email: spec.email },
      update: { name: spec.name, emailVerified: EmailVerified.TRUE },
      create: {
        name: spec.name,
        email: spec.email,
        password: passwordHash,
        role: Role.USER,
        emailVerified: EmailVerified.TRUE,
        welcomeMessage: `Welcome to KickFlow, ${spec.name}!`,
      },
    });

    const addresses = [];
    for (const addr of spec.addresses) {
      let existing = await prisma.address.findFirst({
        where: {
          userID: user.id,
          street: addr.street,
          city: addr.city,
          postalCode: addr.postalCode,
          country: addr.country,
        },
      });
      if (!existing) {
        existing = await prisma.address.create({
          data: { userID: user.id, ...addr },
        });
      }
      addresses.push(existing);
    }

    buyersByKey[spec.key] = { user, addresses };
  }

  return {
    adminUser,
    sellersBySlug,
    sellerUsersBySlug,
    sellerCommissionBySlug,
    buyersByKey,
  };
}

const SELLER_CONDITION_NOTES = {
  "sole-district":
    "Brand new deadstock pair inspected in Sandton. Unworn uppers, clean midsoles, factory lacing intact, shipped double-boxed.",
  "cape-kicks-collective":
    "Deadstock pair verified through Cape Kicks Collective's multi-point authenticity and stitching check in Woodstock.",
  "durban-sole-exchange":
    "Brand new unworn pair from Durban Sole Exchange. Inspected for canvas/suede finish, eyelets, and sole uniformity prior to dispatch.",
  "pretoria-trail-vault":
    "Brand new authorised-stockist pair stored in climate-controlled Pretoria vault. Factory tags attached with zero try-on wear.",
  "jozi-heat-supply":
    "Unworn deadstock pair curated at Jozi Heat Supply (Rosebank). Verified label, insole stamp, and midsole glue seams before shipping.",
};

function deriveListingMetadata(sellerSlug, brand, category) {
  const normalizedBrand = String(brand ?? "").toLowerCase();
  const normalizedCategory = String(category ?? "").toLowerCase();

  let sizingNotes = "True to UK size — order your regular sneaker size.";
  if (normalizedBrand === "converse") {
    sizingNotes = "Runs half a size large — consider sizing down 0.5 UK for a snug fit.";
  } else if (normalizedBrand === "timberland" && normalizedCategory === "boots") {
    sizingNotes = "Roomy boot fit — consider sizing down 0.5 UK unless wearing thick socks.";
  } else if (normalizedCategory === "football boots") {
    sizingNotes = "Snug athletic fit — order your regular UK size, or go up 0.5 UK for wider feet.";
  } else if (normalizedBrand === "asics" || normalizedBrand === "new balance") {
    sizingNotes = "True to UK size with supportive midfoot lockdown and cushioned forefoot.";
  }

  return {
    conditionNotes:
      SELLER_CONDITION_NOTES[sellerSlug] ??
      "Brand new unworn pair inspected before dispatch.",
    sizingNotes,
    boxIncluded: true,
  };
}

function normalizeCatalogKey(brand, name) {
  const cleanBrand = String(brand ?? "").trim().toLowerCase().replace(/\s+/g, " ");
  let cleanName = String(name ?? "").trim().toLowerCase().replace(/\s+/g, " ");
  if (cleanBrand && cleanName.startsWith(`${cleanBrand} `)) {
    cleanName = cleanName.slice(cleanBrand.length + 1).trim();
  }
  if (cleanBrand === "timberland" && cleanName === "6-inch premium waterproof boot") {
    cleanName = "6-inch premium boot";
  }
  return `${cleanBrand}::${cleanName}`;
}

async function consolidateDuplicateCatalogProducts() {
  const allProducts = await prisma.product.findMany({
    include: { colorways: true, listings: true, reviews: true, wishlistItems: true },
    orderBy: { id: "asc" },
  });

  const groups = new Map();
  for (const product of allProducts) {
    const key = normalizeCatalogKey(product.brand, product.name);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(product);
  }

  for (const [, group] of groups) {
    if (group.length < 2) continue;
    // Prefer the lowest-ID product that already has reviews or listings as the canonical parent.
    const sorted = [...group].sort((a, b) => {
      const scoreA = a.reviews.length * 10 + a.listings.length;
      const scoreB = b.reviews.length * 10 + b.listings.length;
      return scoreB - scoreA || a.id - b.id;
    });
    const canonical = sorted[0];
    const duplicates = sorted.slice(1);

    for (const dup of duplicates) {
      await prisma.$transaction(async (tx) => {
        if (!canonical.modelNumber && dup.modelNumber) {
          await tx.product.update({
            where: { id: canonical.id },
            data: { modelNumber: dup.modelNumber },
          });
          canonical.modelNumber = dup.modelNumber;
        }

        const canonicalColorways = await tx.productColorway.findMany({
          where: { productId: canonical.id },
        });
        const cwByName = new Map(
          canonicalColorways.map((cw) => [cw.name.trim().toLowerCase(), cw]),
        );

        for (const dupCw of dup.colorways) {
          const existingCanonicalCw = cwByName.get(dupCw.name.trim().toLowerCase());
          if (existingCanonicalCw) {
            const dupLcs = await tx.listingColorway.findMany({
              where: { productColorwayId: dupCw.id },
            });
            for (const lc of dupLcs) {
              const conflict = await tx.listingColorway.findUnique({
                where: {
                  listingId_productColorwayId: {
                    listingId: lc.listingId,
                    productColorwayId: existingCanonicalCw.id,
                  },
                },
              });
              if (!conflict) {
                await tx.listingColorway.update({
                  where: { id: lc.id },
                  data: { productColorwayId: existingCanonicalCw.id },
                });
              }
            }
            await tx.productColorway.delete({ where: { id: dupCw.id } });
          } else {
            const moved = await tx.productColorway.update({
              where: { id: dupCw.id },
              data: { productId: canonical.id },
            });
            cwByName.set(moved.name.trim().toLowerCase(), moved);
          }
        }

        await tx.listing.updateMany({
          where: { productId: dup.id },
          data: { productId: canonical.id },
        });

        await tx.productReview.updateMany({
          where: { productId: dup.id },
          data: { productId: canonical.id },
        });

        for (const wl of dup.wishlistItems) {
          const existingWl = await tx.wishlistItem.findUnique({
            where: { userId_productId: { userId: wl.userId, productId: canonical.id } },
          });
          if (existingWl) {
            await tx.wishlistItem.delete({ where: { id: wl.id } });
          } else {
            await tx.wishlistItem.update({
              where: { id: wl.id },
              data: { productId: canonical.id },
            });
          }
        }

        await tx.product.delete({ where: { id: dup.id } });
      });
    }
  }
}

async function seedCatalogueListingsAndMedia(sellersBySlug) {
  const productsByKey = {};
  const colorwaysBySlug = {};
  const listingsBySlug = {};

  const activeSaleStartsAt = daysOffset(-5);
  const activeSaleEndsAt = daysOffset(20);

  // 1a. Batch-seed canonical Products (grouped by brand + name).
  const existingProducts = await prisma.product.findMany();
  for (const p of existingProducts) {
    productsByKey[`${p.brand}::${p.name}`] = p;
  }

  const missingProducts = [];
  const seenMissingKeys = new Set();
  for (const shoe of SUPPLIED_SNEAKERS) {
    const key = `${shoe.brand}::${shoe.name}`;
    if (!productsByKey[key] && !seenMissingKeys.has(key)) {
      seenMissingKeys.add(key);
      missingProducts.push({
        name: shoe.name,
        brand: shoe.brand,
        category: shoe.category,
        modelNumber: null,
        description: shoe.description,
      });
    }
  }
  if (missingProducts.length) {
    await prisma.product.createMany({ data: missingProducts });
    const refreshedProducts = await prisma.product.findMany();
    for (const p of refreshedProducts) {
      productsByKey[`${p.brand}::${p.name}`] = p;
    }
  }

  // 1b. Batch-seed ProductColorways.
  const colorwayRows = SUPPLIED_SNEAKERS.map((shoe) => ({
    productId: productsByKey[`${shoe.brand}::${shoe.name}`].id,
    name: shoe.color,
    color: shoe.color,
    colorHex: shoe.colorHex,
  }));
  await prisma.productColorway.createMany({
    data: colorwayRows,
    skipDuplicates: true,
  });
  const allColorways = await prisma.productColorway.findMany();
  const colorwayByProductAndName = new Map(
    allColorways.map((cw) => [`${cw.productId}::${cw.name}`, cw]),
  );

  for (const shoe of SUPPLIED_SNEAKERS) {
    const product = productsByKey[`${shoe.brand}::${shoe.name}`];
    const productColorway = colorwayByProductAndName.get(
      `${product.id}::${shoe.color}`,
    );
    colorwaysBySlug[shoe.slug] = { product, productColorway, shoe };
  }

  // 1c. Load existing listings for our seeded sellers in one query to avoid per-listing lookups.
  const seededSellerIds = Object.values(sellersBySlug).map((s) => s.id);
  const existingListings = await prisma.listing.findMany({
    where: { sellerId: { in: seededSellerIds } },
    include: { colorways: true },
  });
  const findExistingListing = (sellerId, productId, productColorwayId) =>
    existingListings.find(
      (l) =>
        l.sellerId === sellerId &&
        l.productId === productId &&
        l.colorways.some((c) => c.productColorwayId === productColorwayId),
    );

  // Build combined list of all 36 listings (31 primary + 5 competing) and upsert/create in parallel batches.
  const allListingSpecs = [
    ...SUPPLIED_SNEAKERS.map((shoe) => ({
      slug: shoe.slug,
      sellerSlug: shoe.sellerSlug,
      sourceSlug: shoe.slug,
      price: shoe.price,
      description: shoe.description,
      sale: shoe.sale,
      discount: shoe.sale ? shoe.discount : 0,
      saleStartsAt: shoe.sale ? activeSaleStartsAt : null,
      saleEndsAt: shoe.sale ? activeSaleEndsAt : null,
      numRemaining: shoe.numRemaining,
      isCompeting: false,
    })),
    ...COMPETING_SELLER_LISTINGS.map((c) => ({
      slug: c.slug,
      sellerSlug: c.sellerSlug,
      sourceSlug: c.sourceSlug,
      price: c.price,
      description: c.description,
      sale: c.sale,
      discount: c.discount,
      saleStartsAt: null,
      saleEndsAt: null,
      numRemaining: c.numRemaining,
      isCompeting: true,
    })),
  ];

  // Process listings in bounded parallel batches of 6 to stay friendly to PgBouncer while being fast.
  const listingColorwaysToCreate = [];
  for (let i = 0; i < allListingSpecs.length; i += 6) {
    const chunk = allListingSpecs.slice(i, i + 6);
    await Promise.all(
      chunk.map(async (spec) => {
        const { product, productColorway, shoe } = colorwaysBySlug[spec.sourceSlug];
        const seller = sellersBySlug[spec.sellerSlug];
        const listingStatus =
          spec.numRemaining > 0 ? ListingStatus.ACTIVE : ListingStatus.SOLD_OUT;
        const listingMeta = deriveListingMetadata(
          spec.sellerSlug,
          shoe.brand,
          shoe.category,
        );
        const listingData = {
          price: spec.price,
          description: spec.description,
          conditionNotes: listingMeta.conditionNotes,
          sizingNotes: listingMeta.sizingNotes,
          boxIncluded: listingMeta.boxIncluded,
          sale: spec.sale,
          discount: spec.discount,
          saleStartsAt: spec.saleStartsAt,
          saleEndsAt: spec.saleEndsAt,
          status: listingStatus,
        };

        const existing = findExistingListing(
          seller.id,
          product.id,
          productColorway.id,
        );
        const listing = existing
          ? await prisma.listing.update({
              where: { id: existing.id },
              data: listingData,
            })
          : await prisma.listing.create({
              data: {
                sellerId: seller.id,
                productId: product.id,
                ...listingData,
              },
            });

        listingColorwaysToCreate.push({
          listingId: listing.id,
          productColorwayId: productColorway.id,
        });

        listingsBySlug[spec.slug] = {
          slug: spec.slug,
          seller,
          product,
          productColorway,
          listing,
          listingColorway: null,
          inventoryBySize: {},
          shoe: {
            ...shoe,
            price: spec.price,
            sale: spec.sale,
            discount: spec.discount,
            numRemaining: spec.numRemaining,
          },
          isCompeting: spec.isCompeting,
        };
      }),
    );
  }

  // Batch-create ListingColorways and load them back in 1 query.
  await prisma.listingColorway.createMany({
    data: listingColorwaysToCreate,
    skipDuplicates: true,
  });
  const listingIds = Object.values(listingsBySlug).map((e) => e.listing.id);
  const allListingColorways = await prisma.listingColorway.findMany({
    where: { listingId: { in: listingIds } },
  });
  const lcByKey = new Map(
    allListingColorways.map((lc) => [
      `${lc.listingId}::${lc.productColorwayId}`,
      lc,
    ]),
  );

  const inventoryToCreate = [];
  const imagesToCreate = [];

  for (const entry of Object.values(listingsBySlug)) {
    const lc = lcByKey.get(`${entry.listing.id}::${entry.productColorway.id}`);
    entry.listingColorway = lc;

    for (const { size, quantity } of distributeInventory(
      entry.shoe.size,
      entry.shoe.numRemaining,
    )) {
      inventoryToCreate.push({
        listingColorwayId: lc.id,
        size,
        quantity,
      });
    }

    for (let idx = 0; idx < entry.shoe.image.length; idx += 1) {
      const url = entry.shoe.image[idx];
      const storageKey = `kickflow/listings/${entry.seller.storeSlug}/${entry.slug}/img-${idx + 1}`;
      const isMain = idx === 0;
      const contentType = url.includes(".png") ? "image/png" : "image/jpeg";
      imagesToCreate.push({
        listingColorwayId: lc.id,
        storageKey,
        url,
        title: entry.isCompeting
          ? isMain
            ? `${entry.shoe.name} (${entry.shoe.color}) - ${entry.seller.storeName}`
            : `${entry.shoe.name} (${entry.shoe.color}) Detail ${idx}`
          : isMain
            ? `${entry.shoe.name} (${entry.shoe.color})`
            : `${entry.shoe.name} (${entry.shoe.color}) View ${idx + 1}`,
        altText: `${entry.shoe.name} in ${entry.shoe.color} - angle ${idx + 1}`,
        type: isMain ? ListingImageType.MAIN : ListingImageType.DETAIL,
        sortOrder: idx,
        contentType,
      });
    }
  }

  // Batch insert Inventory and ListingImage rows idempotently via createMany.
  await prisma.inventory.createMany({
    data: inventoryToCreate,
    skipDuplicates: true,
  });
  await prisma.listingImage.createMany({
    data: imagesToCreate,
    skipDuplicates: true,
  });

  // Load persisted inventory rows back into listingsBySlug for downstream carts & orders.
  const allListingColorwayIds = allListingColorways.map((lc) => lc.id);
  const allInventory = await prisma.inventory.findMany({
    where: { listingColorwayId: { in: allListingColorwayIds } },
  });
  const entryByListingColorwayId = new Map(
    Object.values(listingsBySlug).map((entry) => [
      entry.listingColorway.id,
      entry,
    ]),
  );
  for (const inv of allInventory) {
    const entry = entryByListingColorwayId.get(inv.listingColorwayId);
    if (entry) {
      entry.inventoryBySize[inv.size] = inv;
    }
  }

  // 3. Seed ListingAdditionalImage records for flagship listings (extra detail angles)
  const additionalImageSpecs = [
    {
      listingSlug: "nike-air-max-tl-grey-orange",
      storageKey: "kickflow/additional/sole-district/nike-air-max-tl-extra-1",
      url: listingsBySlug["nike-air-max-tl-grey-orange"].shoe.image[5],
      altText: "Nike Air Max TL Grey/Orange heel Air cushioning close-up",
      sortOrder: 0,
    },
    {
      listingSlug: "nike-shox-r4-white-metallic-silver",
      storageKey: "kickflow/additional/cape-kicks/nike-shox-r4-extra-1",
      url: listingsBySlug["nike-shox-r4-white-metallic-silver"].shoe.image[5],
      altText: "Nike Shox R4 heel column inspection angle",
      sortOrder: 0,
    },
    {
      listingSlug: "timberland-6-inch-premium-boot-beige",
      storageKey: "kickflow/additional/pretoria-trail/timberland-6-inch-extra-1",
      url: listingsBySlug["timberland-6-inch-premium-boot-beige"].shoe.image[3],
      altText: "Timberland 6-Inch Premium Boot outsole lug detail",
      sortOrder: 0,
    },
    {
      listingSlug: "converse-chuck-70-colour-pop-navy",
      storageKey: "kickflow/additional/durban-sole/converse-chuck-70-extra-1",
      url: listingsBySlug["converse-chuck-70-colour-pop-navy"].shoe.image[3],
      altText: "Converse Chuck 70 Navy vintage foxing detail",
      sortOrder: 0,
    },
  ];

  for (const extra of additionalImageSpecs) {
    const target = listingsBySlug[extra.listingSlug];
    await prisma.listingAdditionalImage.upsert({
      where: { storageKey: extra.storageKey },
      update: {
        listingId: target.listing.id,
        url: extra.url,
        altText: extra.altText,
        sortOrder: extra.sortOrder,
        contentType: "image/jpeg",
      },
      create: {
        listingId: target.listing.id,
        storageKey: extra.storageKey,
        url: extra.url,
        altText: extra.altText,
        sortOrder: extra.sortOrder,
        contentType: "image/jpeg",
      },
    });
  }

  // 4. Seed ListingVideo metadata on two flagship Pro-plan listings (url null to avoid broken dev video streams)
  const videoSpecs = [
    {
      listingSlug: "nike-air-max-tl-grey-orange",
      storageKey: "kickflow/videos/sole-district/nike-air-max-tl-360-spin.mp4",
      title: "Nike Air Max TL Grey/Orange — 360° Studio Showcase",
      duration: 24,
      contentType: "video/mp4",
      fileSize: 6420180,
    },
    {
      listingSlug: "timberland-6-inch-premium-boot-beige",
      storageKey: "kickflow/videos/pretoria-trail/timberland-6-inch-waterproof-check.mp4",
      title: "Timberland 6-Inch Premium Boot — Nubuck & Lug Detail",
      duration: 31,
      contentType: "video/mp4",
      fileSize: 8145920,
    },
  ];

  for (const vid of videoSpecs) {
    const target = listingsBySlug[vid.listingSlug];
    await prisma.listingVideo.upsert({
      where: { listingId: target.listing.id },
      update: {
        title: vid.title,
        duration: vid.duration,
        contentType: vid.contentType,
        fileSize: vid.fileSize,
      },
      create: {
        listingId: target.listing.id,
        storageKey: vid.storageKey,
        url: null,
        title: vid.title,
        duration: vid.duration,
        contentType: vid.contentType,
        fileSize: vid.fileSize,
      },
    });
  }

  return { productsByKey, listingsBySlug };
}

async function seedCouponsBundlesAndBoosts(sellersBySlug, listingsBySlug) {
  // 1. Seller-specific coupons
  const couponSpecs = [
    {
      sellerSlug: "sole-district",
      code: "SOLEDISTRICT10",
      description: "10% off Sole District orders over R2,000",
      discountType: CouponDiscountType.PERCENTAGE,
      discountValue: 10,
      minimumSpend: 2000,
      appliesToAllListings: true,
      maxRedemptions: 100,
      maxPerCustomer: 1,
      startsAt: daysOffset(-30),
      expiresAt: daysOffset(45),
      status: CouponStatus.ACTIVE,
      listingSlugs: [],
    },
    {
      sellerSlug: "cape-kicks-collective",
      code: "SHOX200",
      description: "R200 off selected Nike Shox releases over R2,500",
      discountType: CouponDiscountType.FIXED_AMOUNT,
      discountValue: 200,
      minimumSpend: 2500,
      appliesToAllListings: false,
      maxRedemptions: 50,
      maxPerCustomer: 1,
      startsAt: daysOffset(-30),
      expiresAt: daysOffset(30),
      status: CouponStatus.ACTIVE,
      listingSlugs: [
        "nike-shox-r4-white-metallic-silver",
        "nike-shox-ride-2-new-white",
        "nike-shox-nz-white",
        "nike-shox-tl-cream",
      ],
    },
    {
      sellerSlug: "durban-sole-exchange",
      code: "CHUCK150",
      description: "R150 off Converse classics at Durban Sole Exchange",
      discountType: CouponDiscountType.FIXED_AMOUNT,
      discountValue: 150,
      minimumSpend: 1700,
      appliesToAllListings: true,
      maxRedemptions: 80,
      maxPerCustomer: 2,
      startsAt: daysOffset(-25),
      expiresAt: daysOffset(35),
      status: CouponStatus.ACTIVE,
      listingSlugs: [],
    },
    {
      sellerSlug: "pretoria-trail-vault",
      code: "TIMB10",
      description: "10% off Timberland boots and mid trail sneakers",
      discountType: CouponDiscountType.PERCENTAGE,
      discountValue: 10,
      minimumSpend: 2500,
      appliesToAllListings: false,
      maxRedemptions: 40,
      maxPerCustomer: 1,
      startsAt: daysOffset(-30),
      expiresAt: daysOffset(40),
      status: CouponStatus.ACTIVE,
      listingSlugs: [
        "timberland-6-inch-premium-boot-beige",
        "timberland-greenstride-motion-6-mid-black-grey",
        "timberland-sprint-trekker-mid-brown",
      ],
    },
  ];

  const couponsByCode = {};
  for (const spec of couponSpecs) {
    const seller = sellersBySlug[spec.sellerSlug];
    const coupon = await prisma.coupon.upsert({
      where: {
        sellerId_code: {
          sellerId: seller.id,
          code: spec.code,
        },
      },
      update: {
        description: spec.description,
        discountType: spec.discountType,
        discountValue: spec.discountValue,
        minimumSpend: spec.minimumSpend,
        appliesToAllListings: spec.appliesToAllListings,
        maxRedemptions: spec.maxRedemptions,
        maxPerCustomer: spec.maxPerCustomer,
        startsAt: spec.startsAt,
        expiresAt: spec.expiresAt,
        status: spec.status,
      },
      create: {
        sellerId: seller.id,
        code: spec.code,
        description: spec.description,
        discountType: spec.discountType,
        discountValue: spec.discountValue,
        minimumSpend: spec.minimumSpend,
        appliesToAllListings: spec.appliesToAllListings,
        maxRedemptions: spec.maxRedemptions,
        maxPerCustomer: spec.maxPerCustomer,
        startsAt: spec.startsAt,
        expiresAt: spec.expiresAt,
        status: spec.status,
      },
    });
    couponsByCode[spec.code] = coupon;

    for (const slug of spec.listingSlugs) {
      const listing = listingsBySlug[slug].listing;
      await prisma.couponListing.upsert({
        where: {
          couponId_listingId: {
            couponId: coupon.id,
            listingId: listing.id,
          },
        },
        update: {},
        create: {
          couponId: coupon.id,
          listingId: listing.id,
        },
      });
    }
  }

  // 2. Bundle discounts (Pro Vault sellers)
  const bundleSpecs = [
    {
      sellerSlug: "sole-district",
      name: "Air Max & AF1 Two-Pair Bundle",
      discountType: CouponDiscountType.PERCENTAGE,
      discountValue: 10,
      minimumItems: 2,
      startsAt: daysOffset(-10),
      expiresAt: daysOffset(30),
      status: CouponStatus.ACTIVE,
      listingSlugs: [
        "nike-air-max-tl-grey-orange",
        "nike-air-force-1-white-silver",
        "nike-air-force-1-cream",
      ],
    },
    {
      sellerSlug: "pretoria-trail-vault",
      name: "Timberland Boot & Trail Combo",
      discountType: CouponDiscountType.FIXED_AMOUNT,
      discountValue: 300,
      minimumItems: 2,
      startsAt: daysOffset(-7),
      expiresAt: daysOffset(35),
      status: CouponStatus.ACTIVE,
      listingSlugs: [
        "timberland-6-inch-premium-boot-beige",
        "timberland-voyager-park-low-tan",
      ],
    },
  ];

  for (const spec of bundleSpecs) {
    const seller = sellersBySlug[spec.sellerSlug];
    let bundle = await prisma.bundleDiscount.findFirst({
      where: { sellerId: seller.id, name: spec.name },
    });
    if (!bundle) {
      bundle = await prisma.bundleDiscount.create({
        data: {
          sellerId: seller.id,
          name: spec.name,
          discountType: spec.discountType,
          discountValue: spec.discountValue,
          minimumItems: spec.minimumItems,
          startsAt: spec.startsAt,
          expiresAt: spec.expiresAt,
          status: spec.status,
        },
      });
    }

    for (const slug of spec.listingSlugs) {
      const listing = listingsBySlug[slug].listing;
      await prisma.bundleDiscountListing.upsert({
        where: {
          bundleDiscountId_listingId: {
            bundleDiscountId: bundle.id,
            listingId: listing.id,
          },
        },
        update: {},
        create: {
          bundleDiscountId: bundle.id,
          listingId: listing.id,
        },
      });
    }
  }

  // 3. Listing boosts
  const boostSpecs = [
    {
      sellerSlug: "sole-district",
      listingSlug: "nike-air-max-tl-grey-orange",
      amount: 149,
      providerPaymentId: "boost_dev_sole_district_airmaxtl_01",
      status: BoostStatus.ACTIVE,
      startsAt: daysOffset(-2),
      endsAt: daysOffset(5),
    },
    {
      sellerSlug: "cape-kicks-collective",
      listingSlug: "nike-shox-r4-white-metallic-silver",
      amount: 149,
      providerPaymentId: "boost_dev_cape_kicks_shoxr4_01",
      status: BoostStatus.ACTIVE,
      startsAt: daysOffset(-1),
      endsAt: daysOffset(6),
    },
    {
      sellerSlug: "pretoria-trail-vault",
      listingSlug: "timberland-6-inch-premium-boot-beige",
      amount: 99,
      providerPaymentId: "boost_dev_pretoria_trail_timbboot_01",
      status: BoostStatus.COMPLETED,
      startsAt: daysOffset(-14),
      endsAt: daysOffset(-7),
    },
  ];

  for (const spec of boostSpecs) {
    const seller = sellersBySlug[spec.sellerSlug];
    const listing = listingsBySlug[spec.listingSlug].listing;
    await prisma.listingBoost.upsert({
      where: { providerPaymentId: spec.providerPaymentId },
      update: {
        status: spec.status,
        startsAt: spec.startsAt,
        endsAt: spec.endsAt,
      },
      create: {
        sellerId: seller.id,
        listingId: listing.id,
        amount: spec.amount,
        currency: "ZAR",
        provider: "dev-stripe-sandbox",
        providerPaymentId: spec.providerPaymentId,
        status: spec.status,
        startsAt: spec.startsAt,
        endsAt: spec.endsAt,
      },
    });
  }

  return { couponsByCode };
}

async function seedCartsAndWishlists(buyersByKey, listingsBySlug) {
  // 1. Shopping carts for 3 active buyers (every CartItem references available stock with quantity <= inventory.quantity)
  const cartSpecs = [
    {
      buyerKey: "lerato",
      items: [
        { listingSlug: "nike-p-6000-black-green", size: 8, quantity: 1 },
        { listingSlug: "converse-chuck-70-seasonal-low-vintage-blue", size: 8, quantity: 1 },
      ],
    },
    {
      buyerKey: "mpho",
      items: [
        { listingSlug: "nike-air-force-1-vibram-white-grey", size: 10, quantity: 1 },
      ],
    },
    {
      buyerKey: "devon",
      items: [
        { listingSlug: "timberland-boat-loafer-beige", size: 9, quantity: 1 },
        { listingSlug: "converse-chuck-taylor-throwback-low-grey", size: 9, quantity: 2 },
      ],
    },
  ];

  for (const spec of cartSpecs) {
    const buyer = buyersByKey[spec.buyerKey].user;
    const cart = await prisma.cart.upsert({
      where: { userID: buyer.id },
      update: {},
      create: { userID: buyer.id },
    });

    for (const item of spec.items) {
      const inv = listingsBySlug[item.listingSlug].inventoryBySize[item.size];
      if (!inv || inv.quantity < item.quantity) {
        throw new Error(
          `Insufficient stock for cart item ${item.listingSlug} size ${item.size} (have ${inv?.quantity}, need ${item.quantity}).`,
        );
      }
      await prisma.cartItems.upsert({
        where: {
          cartID_inventoryId: {
            cartID: cart.id,
            inventoryId: inv.id,
          },
        },
        update: { quantity: item.quantity },
        create: {
          cartID: cart.id,
          inventoryId: inv.id,
          quantity: item.quantity,
        },
      });
    }
  }

  // 2. Wishlists connecting buyers to canonical catalogue Products
  const wishlistSpecs = [
    { buyerKey: "lerato", listingSlug: "nike-shox-r4-white-metallic-silver" },
    { buyerKey: "lerato", listingSlug: "timberland-6-inch-premium-boot-beige" },
    { buyerKey: "mpho", listingSlug: "nike-air-max-tl-grey-orange" },
    { buyerKey: "mpho", listingSlug: "converse-run-star-motion-platform-hi-black-black" },
    { buyerKey: "ayesha", listingSlug: "nike-air-max-portal-coconut-milk-ash" },
    { buyerKey: "ayesha", listingSlug: "converse-chuck-70-colour-pop-navy" },
    { buyerKey: "pieter", listingSlug: "timberland-greenstride-motion-6-mid-black-grey" },
    { buyerKey: "nomfundo", listingSlug: "nike-shox-nz-white" },
    { buyerKey: "nomfundo", listingSlug: "converse-chuck-taylor-colour-pop-hi-green" },
    { buyerKey: "devon", listingSlug: "nike-air-force-1-essential-tech-grey-white" },
  ];

  await prisma.wishlistItem.createMany({
    data: wishlistSpecs.map((spec) => ({
      userId: buyersByKey[spec.buyerKey].user.id,
      productId: listingsBySlug[spec.listingSlug].product.id,
    })),
    skipDuplicates: true,
  });
}

function getEffectiveUnitPriceCents(listingEntry) {
  const baseCents = toCents(listingEntry.listing.price);
  if (!listingEntry.listing.sale || !listingEntry.listing.discount) {
    return baseCents;
  }
  return Math.round((baseCents * (100 - listingEntry.listing.discount)) / 100);
}

// Creates or retrieves an entire financially reconciled multi-seller Order inside a Prisma transaction.
async function seedReconciledOrder(
  spec,
  buyersByKey,
  sellersBySlug,
  sellerCommissionBySlug,
  listingsBySlug,
  couponsByCode,
) {
  const existingPayment = await prisma.payment.findUnique({
    where: { idempotencyKey: spec.paymentIdempotencyKey },
    include: {
      order: {
        include: {
          sellerOrders: {
            include: { items: true },
          },
        },
      },
    },
  });

  if (existingPayment) {
    const sellerOrdersBySlug = {};
    for (const so of existingPayment.order.sellerOrders) {
      const sellerSlug = Object.keys(sellersBySlug).find(
        (slug) => sellersBySlug[slug].id === so.sellerId,
      );
      sellerOrdersBySlug[sellerSlug] = so;
    }
    return {
      order: existingPayment.order,
      payment: existingPayment,
      sellerOrdersBySlug,
    };
  }

  const buyerRecord = buyersByKey[spec.buyerKey];
  const buyer = buyerRecord.user;
  const address = buyerRecord.addresses[spec.addressIndex ?? 0];

  // Pre-calculate exact financial figures in integer cents before touching DB.
  const preparedSellerOrders = spec.sellerOrders.map((soSpec) => {
    const seller = sellersBySlug[soSpec.sellerSlug];
    const commissionRate = sellerCommissionBySlug[soSpec.sellerSlug];
    const coupon = soSpec.couponCode ? couponsByCode[soSpec.couponCode] : null;

    const preparedItems = soSpec.items.map((itemSpec) => {
      const listingEntry = listingsBySlug[itemSpec.listingSlug];
      if (listingEntry.seller.id !== seller.id) {
        throw new Error(
          `Order integrity error: listing ${itemSpec.listingSlug} does not belong to seller ${soSpec.sellerSlug}.`,
        );
      }
      const inv = listingEntry.inventoryBySize[itemSpec.size];
      if (!inv) {
        throw new Error(
          `Missing inventory for ${itemSpec.listingSlug} size ${itemSpec.size}.`,
        );
      }

      const originalUnitCents = getEffectiveUnitPriceCents(listingEntry);
      const originalLineCents = originalUnitCents * itemSpec.quantity;

      return {
        listingEntry,
        inv,
        quantity: itemSpec.quantity,
        originalUnitCents,
        originalLineCents,
        couponDiscountCents: 0,
      };
    });

    const subtotalCents = preparedItems.reduce(
      (sum, item) => sum + item.originalLineCents,
      0,
    );

    let couponDiscountCents = 0;
    if (coupon) {
      if (coupon.discountType === CouponDiscountType.PERCENTAGE) {
        couponDiscountCents = calcPercentCents(
          subtotalCents,
          Number(coupon.discountValue),
        );
      } else {
        couponDiscountCents = Math.min(
          subtotalCents,
          toCents(coupon.discountValue),
        );
      }
      // Allocate coupon discount onto the targeted item (or first item) so item totals match SellerOrder.
      const targetIdx = soSpec.couponTargetItemIndex ?? 0;
      preparedItems[targetIdx].couponDiscountCents = couponDiscountCents;
    }

    const itemsWithFinals = preparedItems.map((item) => {
      const finalLineCents = item.originalLineCents - item.couponDiscountCents;
      const finalUnitCents = Math.round(finalLineCents / item.quantity);
      return {
        ...item,
        finalLineCents,
        finalUnitCents,
      };
    });

    const shippingCents = toCents(soSpec.shippingAmount);
    const totalPriceCents =
      subtotalCents - couponDiscountCents + shippingCents;
    const commissionAmountCents = calcPercentCents(
      totalPriceCents,
      commissionRate,
    );
    const sellerNetCents = totalPriceCents - commissionAmountCents;

    return {
      soSpec,
      seller,
      coupon,
      commissionRate,
      subtotalCents,
      couponDiscountCents,
      shippingCents,
      totalPriceCents,
      commissionAmountCents,
      sellerNetCents,
      items: itemsWithFinals,
    };
  });

  const orderSubtotalCents = preparedSellerOrders.reduce(
    (s, so) => s + so.subtotalCents,
    0,
  );
  const orderDiscountCents = preparedSellerOrders.reduce(
    (s, so) => s + so.couponDiscountCents,
    0,
  );
  const orderShippingCents = preparedSellerOrders.reduce(
    (s, so) => s + so.shippingCents,
    0,
  );
  const orderTotalCents = preparedSellerOrders.reduce(
    (s, so) => s + so.totalPriceCents,
    0,
  );

  return prisma.$transaction(
    async (tx) => {
      const order = await tx.order.create({
        data: {
          userID: buyer.id,
          addressID: address.id,
          status: spec.orderStatus,
          subtotal: fromCents(orderSubtotalCents),
          discountTotal: fromCents(orderDiscountCents),
          shippingTotal: fromCents(orderShippingCents),
          totalPrice: fromCents(orderTotalCents),
          createdAt: spec.createdAt,
        },
      });

      const sellerOrdersBySlug = {};

      for (const prep of preparedSellerOrders) {
        const so = await tx.sellerOrder.create({
          data: {
            orderId: order.id,
            sellerId: prep.seller.id,
            status: prep.soSpec.status,
            subtotal: fromCents(prep.subtotalCents),
            couponDiscount: fromCents(prep.couponDiscountCents),
            shippingAmount: fromCents(prep.shippingCents),
            totalPrice: fromCents(prep.totalPriceCents),
            commissionRate: prep.commissionRate,
            commissionAmount: fromCents(prep.commissionAmountCents),
            sellerNetAmount: fromCents(prep.sellerNetCents),
            sellerPolicySnapshot: prep.seller.sellingPolicy,
            deliveredAt: prep.soSpec.deliveredAt ?? null,
            complaintDeadlineAt: prep.soSpec.complaintDeadlineAt ?? null,
            payoutEligibleAt: prep.soSpec.payoutEligibleAt ?? null,
            payoutOnHold: Boolean(prep.soSpec.payoutOnHold),
            cancellationReason: prep.soSpec.cancellationReason ?? null,
            cancelledAt: prep.soSpec.cancelledAt ?? null,
            createdAt: spec.createdAt,
            items: {
              create: prep.items.map((item) => ({
                listingId: item.listingEntry.listing.id,
                inventoryId: item.inv.id,
                productName: item.listingEntry.product.name,
                productBrand: item.listingEntry.product.brand,
                sellerStoreName: prep.seller.storeName,
                colorwayName: item.listingEntry.productColorway.name,
                size: item.inv.size,
                quantity: item.quantity,
                originalUnitPrice: fromCents(item.originalUnitCents),
                originalLineTotal: fromCents(item.originalLineCents),
                couponDiscount: fromCents(item.couponDiscountCents),
                finalUnitPrice: fromCents(item.finalUnitCents),
                finalLineTotal: fromCents(item.finalLineCents),
              })),
            },
          },
          include: { items: true },
        });

        if (prep.coupon && prep.couponDiscountCents > 0) {
          await tx.couponRedemption.create({
            data: {
              couponId: prep.coupon.id,
              userId: buyer.id,
              sellerOrderId: so.id,
              discountAmount: fromCents(prep.couponDiscountCents),
              redeemedAt: spec.createdAt,
            },
          });
        }

        // Outbound shipment for shipped or delivered SellerOrders
        if (prep.soSpec.shipment) {
          const sh = prep.soSpec.shipment;
          await tx.shipment.create({
            data: {
              sellerOrderId: so.id,
              type: ShipmentType.OUTBOUND,
              status: sh.status,
              courierName: sh.courierName,
              trackingNumber: sh.trackingNumber,
              trackingUrl: `https://tracking.kickflow-dev.example.com/${sh.trackingNumber}`,
              collectionAddressSnapshot: formatSellerCollectionSnapshot(
                prep.seller,
              ),
              deliveryAddressSnapshot: formatAddressSnapshot(
                buyer.name,
                address,
              ),
              courierCost: sh.courierCost,
              estimatedDeliveryAt: sh.estimatedDeliveryAt ?? null,
              bookedAt: sh.bookedAt ?? null,
              collectedAt: sh.collectedAt ?? null,
              deliveredAt: sh.deliveredAt ?? null,
            },
          });
        }

        sellerOrdersBySlug[prep.soSpec.sellerSlug] = so;
      }

      const payment = await tx.payment.create({
        data: {
          orderId: order.id,
          provider: spec.paymentProvider,
          providerPaymentId: spec.providerPaymentId,
          idempotencyKey: spec.paymentIdempotencyKey,
          amount: fromCents(orderTotalCents),
          currency: "ZAR",
          status: spec.paymentStatus,
          paidAt: spec.paidAt ?? null,
          failureReason: spec.failureReason ?? null,
          allocations: {
            create: preparedSellerOrders.map((prep) => ({
              sellerOrderId: sellerOrdersBySlug[prep.soSpec.sellerSlug].id,
              allocatedAmount: fromCents(prep.totalPriceCents),
            })),
          },
        },
      });

      return { order, payment, sellerOrdersBySlug };
    },
    { timeout: 30000 },
  );
}

async function seedOrdersAndPostPurchaseWorkflows(
  buyersByKey,
  sellersBySlug,
  sellerUsersBySlug,
  sellerCommissionBySlug,
  listingsBySlug,
  couponsByCode,
) {
  // 7 realistic orders covering multi-seller checkout, coupons, sales, deliveries,
  // completed/approved/rejected returns, succeeded/pending refunds, open/resolved disputes,
  // in-transit shipping, failed-payment cancellation, and verified product & seller reviews.
  const orderSpecs = [
    {
      key: "order1",
      buyerKey: "lerato",
      orderStatus: OrderStatus.DELIVERED,
      createdAt: daysOffset(-22),
      paymentProvider: "dev-stripe-sandbox",
      providerPaymentId: "pi_dev_kf_0001",
      paymentIdempotencyKey: "seed-pay-order-0001",
      paymentStatus: PaymentStatus.SUCCEEDED,
      paidAt: daysOffset(-22),
      sellerOrders: [
        {
          sellerSlug: "sole-district",
          status: OrderStatus.DELIVERED,
          couponCode: "SOLEDISTRICT10",
          shippingAmount: 99,
          deliveredAt: daysOffset(-18),
          complaintDeadlineAt: daysOffset(-11),
          payoutEligibleAt: daysOffset(-10),
          payoutOnHold: false,
          items: [
            { listingSlug: "nike-air-max-tl-grey-orange", size: 9, quantity: 1 },
          ],
          shipment: {
            status: ShipmentStatus.DELIVERED,
            courierName: "The Courier Guy",
            trackingNumber: "TCG-DEV-261201-001",
            courierCost: 85,
            bookedAt: daysOffset(-21),
            collectedAt: daysOffset(-20),
            estimatedDeliveryAt: daysOffset(-18),
            deliveredAt: daysOffset(-18),
          },
        },
        {
          sellerSlug: "durban-sole-exchange",
          status: OrderStatus.DELIVERED,
          shippingAmount: 99,
          deliveredAt: daysOffset(-17),
          complaintDeadlineAt: daysOffset(-10),
          payoutEligibleAt: daysOffset(-9),
          payoutOnHold: false,
          items: [
            { listingSlug: "converse-chuck-70-colour-pop-navy", size: 8, quantity: 1 },
          ],
          shipment: {
            status: ShipmentStatus.DELIVERED,
            courierName: "RAM Hand-to-Hand Couriers",
            trackingNumber: "RAM-DEV-261201-002",
            courierCost: 92,
            bookedAt: daysOffset(-21),
            collectedAt: daysOffset(-20),
            estimatedDeliveryAt: daysOffset(-17),
            deliveredAt: daysOffset(-17),
          },
        },
      ],
    },
    {
      key: "order2",
      buyerKey: "mpho",
      orderStatus: OrderStatus.DELIVERED,
      createdAt: daysOffset(-19),
      paymentProvider: "dev-payfast-sandbox",
      providerPaymentId: "pf_dev_kf_0002",
      paymentIdempotencyKey: "seed-pay-order-0002",
      paymentStatus: PaymentStatus.PARTIALLY_REFUNDED,
      paidAt: daysOffset(-19),
      sellerOrders: [
        {
          sellerSlug: "cape-kicks-collective",
          status: OrderStatus.DELIVERED,
          couponCode: "SHOX200",
          couponTargetItemIndex: 0,
          shippingAmount: 99,
          deliveredAt: daysOffset(-14),
          complaintDeadlineAt: daysOffset(-7),
          payoutEligibleAt: daysOffset(-6),
          payoutOnHold: false,
          items: [
            { listingSlug: "nike-shox-r4-white-metallic-silver", size: 10, quantity: 1 },
            { listingSlug: "nike-air-force-1-lv8-tech-black-white", size: 9, quantity: 1 },
          ],
          shipment: {
            status: ShipmentStatus.DELIVERED,
            courierName: "Dawn Wing Express",
            trackingNumber: "DWN-DEV-261202-001",
            courierCost: 78,
            bookedAt: daysOffset(-18),
            collectedAt: daysOffset(-17),
            estimatedDeliveryAt: daysOffset(-14),
            deliveredAt: daysOffset(-14),
          },
        },
      ],
    },
    {
      key: "order3",
      buyerKey: "pieter",
      orderStatus: OrderStatus.DELIVERED,
      createdAt: daysOffset(-20),
      paymentProvider: "dev-stripe-sandbox",
      providerPaymentId: "pi_dev_kf_0003",
      paymentIdempotencyKey: "seed-pay-order-0003",
      paymentStatus: PaymentStatus.SUCCEEDED,
      paidAt: daysOffset(-20),
      sellerOrders: [
        {
          sellerSlug: "pretoria-trail-vault",
          status: OrderStatus.DELIVERED,
          couponCode: "TIMB10",
          shippingAmount: 99,
          deliveredAt: daysOffset(-15),
          complaintDeadlineAt: daysOffset(-8),
          payoutEligibleAt: daysOffset(-7),
          payoutOnHold: false,
          items: [
            { listingSlug: "timberland-6-inch-premium-boot-beige", size: 10, quantity: 1 },
          ],
          shipment: {
            status: ShipmentStatus.DELIVERED,
            courierName: "The Courier Guy",
            trackingNumber: "TCG-DEV-261203-001",
            courierCost: 89,
            bookedAt: daysOffset(-19),
            collectedAt: daysOffset(-18),
            estimatedDeliveryAt: daysOffset(-15),
            deliveredAt: daysOffset(-15),
          },
        },
        {
          sellerSlug: "sole-district",
          status: OrderStatus.DELIVERED,
          shippingAmount: 99,
          deliveredAt: daysOffset(-15),
          complaintDeadlineAt: daysOffset(-8),
          payoutEligibleAt: daysOffset(-7),
          payoutOnHold: false,
          items: [
            { listingSlug: "nike-air-max-90-drift-grey", size: 9, quantity: 1 },
          ],
          shipment: {
            status: ShipmentStatus.DELIVERED,
            courierName: "Fastway Couriers ZA",
            trackingNumber: "FWY-DEV-261203-002",
            courierCost: 79,
            bookedAt: daysOffset(-19),
            collectedAt: daysOffset(-18),
            estimatedDeliveryAt: daysOffset(-15),
            deliveredAt: daysOffset(-15),
          },
        },
      ],
    },
    {
      key: "order4",
      buyerKey: "ayesha",
      orderStatus: OrderStatus.DELIVERED,
      createdAt: daysOffset(-8),
      paymentProvider: "dev-stripe-sandbox",
      providerPaymentId: "pi_dev_kf_0004",
      paymentIdempotencyKey: "seed-pay-order-0004",
      paymentStatus: PaymentStatus.SUCCEEDED,
      paidAt: daysOffset(-8),
      sellerOrders: [
        {
          sellerSlug: "jozi-heat-supply",
          status: OrderStatus.DELIVERED,
          shippingAmount: 99,
          deliveredAt: daysOffset(-3),
          complaintDeadlineAt: daysOffset(4),
          payoutEligibleAt: daysOffset(5),
          payoutOnHold: true,
          items: [
            { listingSlug: "jozi-heat-nike-air-max-tl-black", size: 8, quantity: 1 },
          ],
          shipment: {
            status: ShipmentStatus.DELIVERED,
            courierName: "The Courier Guy",
            trackingNumber: "TCG-DEV-261204-001",
            courierCost: 95,
            bookedAt: daysOffset(-7),
            collectedAt: daysOffset(-6),
            estimatedDeliveryAt: daysOffset(-3),
            deliveredAt: daysOffset(-3),
          },
        },
        {
          sellerSlug: "durban-sole-exchange",
          status: OrderStatus.DELIVERED,
          couponCode: "CHUCK150",
          shippingAmount: 0,
          deliveredAt: daysOffset(-4),
          complaintDeadlineAt: daysOffset(3),
          payoutEligibleAt: daysOffset(4),
          payoutOnHold: true,
          items: [
            { listingSlug: "converse-run-star-motion-platform-hi-black-black", size: 7, quantity: 1 },
          ],
          shipment: {
            status: ShipmentStatus.DELIVERED,
            courierName: "RAM Hand-to-Hand Couriers",
            trackingNumber: "RAM-DEV-261204-002",
            courierCost: 65,
            bookedAt: daysOffset(-7),
            collectedAt: daysOffset(-6),
            estimatedDeliveryAt: daysOffset(-4),
            deliveredAt: daysOffset(-4),
          },
        },
      ],
    },
    {
      key: "order5",
      buyerKey: "nomfundo",
      orderStatus: OrderStatus.DELIVERED,
      createdAt: daysOffset(-15),
      paymentProvider: "dev-payfast-sandbox",
      providerPaymentId: "pf_dev_kf_0005",
      paymentIdempotencyKey: "seed-pay-order-0005",
      paymentStatus: PaymentStatus.SUCCEEDED,
      paidAt: daysOffset(-15),
      sellerOrders: [
        {
          sellerSlug: "sole-district",
          status: OrderStatus.DELIVERED,
          shippingAmount: 0,
          deliveredAt: daysOffset(-10),
          complaintDeadlineAt: daysOffset(-3),
          payoutEligibleAt: daysOffset(-2),
          payoutOnHold: false,
          items: [
            { listingSlug: "nike-air-force-1-white-silver", size: 7, quantity: 1 },
            { listingSlug: "nike-air-force-1-cream", size: 7, quantity: 1 },
          ],
          shipment: {
            status: ShipmentStatus.DELIVERED,
            courierName: "The Courier Guy",
            trackingNumber: "TCG-DEV-261205-001",
            courierCost: 85,
            bookedAt: daysOffset(-14),
            collectedAt: daysOffset(-13),
            estimatedDeliveryAt: daysOffset(-10),
            deliveredAt: daysOffset(-10),
          },
        },
        {
          sellerSlug: "cape-kicks-collective",
          status: OrderStatus.DELIVERED,
          shippingAmount: 99,
          deliveredAt: daysOffset(-10),
          complaintDeadlineAt: daysOffset(-3),
          payoutEligibleAt: daysOffset(-2),
          payoutOnHold: false,
          items: [
            { listingSlug: "nike-shox-tl-cream", size: 8, quantity: 1 },
          ],
          shipment: {
            status: ShipmentStatus.DELIVERED,
            courierName: "Dawn Wing Express",
            trackingNumber: "DWN-DEV-261205-002",
            courierCost: 90,
            bookedAt: daysOffset(-14),
            collectedAt: daysOffset(-13),
            estimatedDeliveryAt: daysOffset(-10),
            deliveredAt: daysOffset(-10),
          },
        },
      ],
    },
    {
      key: "order6",
      buyerKey: "devon",
      orderStatus: OrderStatus.SHIPPED,
      createdAt: daysOffset(-3),
      paymentProvider: "dev-stripe-sandbox",
      providerPaymentId: "pi_dev_kf_0006",
      paymentIdempotencyKey: "seed-pay-order-0006",
      paymentStatus: PaymentStatus.SUCCEEDED,
      paidAt: daysOffset(-3),
      sellerOrders: [
        {
          sellerSlug: "pretoria-trail-vault",
          status: OrderStatus.SHIPPED,
          shippingAmount: 99,
          payoutOnHold: false,
          items: [
            { listingSlug: "timberland-greenstride-motion-6-mid-black-grey", size: 9, quantity: 1 },
          ],
          shipment: {
            status: ShipmentStatus.IN_TRANSIT,
            courierName: "The Courier Guy",
            trackingNumber: "TCG-DEV-261206-001",
            courierCost: 95,
            bookedAt: daysOffset(-2),
            collectedAt: daysOffset(-2),
            estimatedDeliveryAt: daysOffset(2),
            deliveredAt: null,
          },
        },
      ],
    },
    {
      key: "order7",
      buyerKey: "devon",
      orderStatus: OrderStatus.CANCELLED,
      createdAt: daysOffset(-6),
      paymentProvider: "dev-stripe-sandbox",
      providerPaymentId: "pi_dev_kf_0007",
      paymentIdempotencyKey: "seed-pay-order-0007",
      paymentStatus: PaymentStatus.FAILED,
      failureReason: "Sandbox card authorization declined (insufficient funds)",
      sellerOrders: [
        {
          sellerSlug: "durban-sole-exchange",
          status: OrderStatus.CANCELLED,
          shippingAmount: 99,
          payoutOnHold: false,
          cancellationReason: "Order automatically cancelled after payment authorization failed.",
          cancelledAt: daysOffset(-6),
          items: [
            { listingSlug: "converse-chuck-taylor-throwback-low-gold-palm", size: 10, quantity: 1 },
          ],
        },
      ],
    },
  ];

  const ordersByKey = {};
  for (const spec of orderSpecs) {
    ordersByKey[spec.key] = await seedReconciledOrder(
      spec,
      buyersByKey,
      sellersBySlug,
      sellerCommissionBySlug,
      listingsBySlug,
      couponsByCode,
    );
  }

  // ------------------------------------------------------------------
  // Verified Reviews (ONLY on DELIVERED, non-returned OrderItems)
  // ------------------------------------------------------------------
  const o1Sole = ordersByKey.order1.sellerOrdersBySlug["sole-district"];
  const o1Durban = ordersByKey.order1.sellerOrdersBySlug["durban-sole-exchange"];
  const o2Cape = ordersByKey.order2.sellerOrdersBySlug["cape-kicks-collective"];
  const o3Pretoria = ordersByKey.order3.sellerOrdersBySlug["pretoria-trail-vault"];
  const o3Sole = ordersByKey.order3.sellerOrdersBySlug["sole-district"];
  const o5Sole = ordersByKey.order5.sellerOrdersBySlug["sole-district"];
  const o5Cape = ordersByKey.order5.sellerOrdersBySlug["cape-kicks-collective"];

  const productReviewsSpec = [
    {
      buyerKey: "lerato",
      orderItem: o1Sole.items[0],
      productId: listingsBySlug["nike-air-max-tl-grey-orange"].product.id,
      rating: 4,
      title: "Great cushioning for daily wear",
      comment:
        "Comfortable and stylish, great cushioning for daily wear. Runs slightly large, recommend sizing down half a size.",
    },
    {
      buyerKey: "lerato",
      orderItem: o1Durban.items[0],
      productId: listingsBySlug["converse-chuck-70-colour-pop-navy"].product.id,
      rating: 5,
      title: "Noticeably better Chuck 70 build",
      comment:
        "The Chuck 70 quality is noticeably better than the classic Chuck, very comfortable with heavyweight navy canvas.",
    },
    {
      buyerKey: "mpho",
      orderItem: o2Cape.items[0],
      productId: listingsBySlug["nike-shox-r4-white-metallic-silver"].product.id,
      rating: 5,
      title: "Spring-loaded Shox comfort",
      comment:
        "The Shox cushioning is incredible, feels like walking on springs. Clean metallic silver finish and worth the price.",
    },
    {
      buyerKey: "pieter",
      orderItem: o3Pretoria.items[0],
      productId: listingsBySlug["timberland-6-inch-premium-boot-beige"].product.id,
      rating: 5,
      title: "Built like a tank",
      comment:
        "The original work boot, incredibly durable and comfortable once broken in. Worth every cent for Gauteng rain.",
    },
    {
      buyerKey: "pieter",
      orderItem: o3Sole.items[0],
      productId: listingsBySlug["nike-air-max-90-drift-grey"].product.id,
      rating: 5,
      title: "Timeless grey colourway",
      comment:
        "A timeless silhouette with modern comfort. Great everyday sneaker that pairs with almost everything.",
    },
    {
      buyerKey: "nomfundo",
      orderItem: o5Sole.items[0],
      productId: listingsBySlug["nike-air-force-1-white-silver"].product.id,
      rating: 5,
      title: "Crisp classic AF1",
      comment:
        "The classic AF1, never disappoints. Durable leather, sharp silver accents, and easy to keep clean.",
    },
    {
      buyerKey: "nomfundo",
      orderItem: o5Cape.items[0],
      productId: listingsBySlug["nike-shox-tl-cream"].product.id,
      rating: 4,
      title: "Statement cream silhouette",
      comment:
        "Premium feel and unique silhouette, definitely a statement shoe. Arrived neatly double-boxed from Cape Town.",
    },
  ];

  for (const rev of productReviewsSpec) {
    await prisma.productReview.upsert({
      where: { orderItemId: rev.orderItem.id },
      update: {
        rating: rev.rating,
        title: rev.title,
        comment: rev.comment,
      },
      create: {
        userId: buyersByKey[rev.buyerKey].user.id,
        productId: rev.productId,
        orderItemId: rev.orderItem.id,
        rating: rev.rating,
        title: rev.title,
        comment: rev.comment,
      },
    });
  }

  const sellerReviewsSpec = [
    {
      buyerKey: "lerato",
      sellerSlug: "sole-district",
      orderItem: o1Sole.items[0],
      rating: 5,
      title: "Fast Sandton dispatch",
      comment:
        "Double-boxed neatly and delivered to Sandton ahead of schedule. Authenticity check seal was intact.",
    },
    {
      buyerKey: "lerato",
      sellerSlug: "durban-sole-exchange",
      orderItem: o1Durban.items[0],
      rating: 5,
      title: "Smooth Durban-to-Jozi delivery",
      comment:
        "Tracking updates were accurate and the Chuck 70 pair arrived spotless.",
    },
    {
      buyerKey: "mpho",
      sellerSlug: "cape-kicks-collective",
      orderItem: o2Cape.items[0],
      rating: 5,
      title: "Helpful sizing support",
      comment:
        "Great local store in Woodstock — fast delivery and handled my separate size return smoothly.",
    },
    {
      buyerKey: "pieter",
      sellerSlug: "pretoria-trail-vault",
      orderItem: o3Pretoria.items[0],
      rating: 5,
      title: "Authentic Timberland stockist",
      comment:
        "Boots were pristine inside the box and seller responded quickly when I asked about the outer courier carton.",
    },
    {
      buyerKey: "nomfundo",
      sellerSlug: "sole-district",
      orderItem: o5Sole.items[0],
      rating: 4,
      title: "Reliable packaging",
      comment:
        "Both Air Force 1 pairs arrived clean and true to listing photos. Clear return policy.",
    },
  ];

  for (const rev of sellerReviewsSpec) {
    await prisma.sellerReview.upsert({
      where: { orderItemId: rev.orderItem.id },
      update: {
        rating: rev.rating,
        title: rev.title,
        comment: rev.comment,
      },
      create: {
        userId: buyersByKey[rev.buyerKey].user.id,
        sellerId: sellersBySlug[rev.sellerSlug].id,
        orderItemId: rev.orderItem.id,
        rating: rev.rating,
        title: rev.title,
        comment: rev.comment,
      },
    });
  }

  // ------------------------------------------------------------------
  // Returns, Return Shipments, and Refunds
  // ------------------------------------------------------------------
  // 1) COMPLETED Return + DELIVERED Return Shipment + SUCCEEDED Refund on Order 2 Item 2 (AF1 LV8 Tech)
  const o2ReturnItem = o2Cape.items[1];
  let return1 = await prisma.returnRequest.findFirst({
    where: {
      orderItemId: o2ReturnItem.id,
      userId: buyersByKey.mpho.user.id,
    },
  });
  if (!return1) {
    return1 = await prisma.returnRequest.create({
      data: {
        orderItemId: o2ReturnItem.id,
        userId: buyersByKey.mpho.user.id,
        quantity: 1,
        reason: "Toe box fits narrower than expected",
        description:
          "Tried indoors on carpet for two minutes; returning unworn in original box with tags attached.",
        status: ReturnStatus.COMPLETED,
        requestedAt: daysOffset(-13),
        receivedAt: daysOffset(-10),
        completedAt: daysOffset(-9),
      },
    });
  }

  const return1Tracking = "DWN-RET-261202-001";
  const existingRet1Shipment = await prisma.shipment.findFirst({
    where: { sellerOrderId: o2Cape.id, trackingNumber: return1Tracking },
  });
  if (!existingRet1Shipment) {
    await prisma.shipment.create({
      data: {
        sellerOrderId: o2Cape.id,
        returnRequestId: return1.id,
        type: ShipmentType.RETURN,
        status: ShipmentStatus.DELIVERED,
        courierName: "Dawn Wing Express",
        trackingNumber: return1Tracking,
        trackingUrl: `https://tracking.kickflow-dev.example.com/${return1Tracking}`,
        collectionAddressSnapshot: formatAddressSnapshot(
          buyersByKey.mpho.user.name,
          buyersByKey.mpho.addresses[0],
        ),
        deliveryAddressSnapshot: formatSellerCollectionSnapshot(
          sellersBySlug["cape-kicks-collective"],
        ),
        courierCost: 75,
        bookedAt: daysOffset(-12),
        collectedAt: daysOffset(-11),
        deliveredAt: daysOffset(-10),
      },
    });
  }

  await prisma.refund.upsert({
    where: { providerRefundId: "re_dev_kf_order2_item2" },
    update: {},
    create: {
      orderId: ordersByKey.order2.order.id,
      sellerOrderId: o2Cape.id,
      orderItemId: o2ReturnItem.id,
      returnRequestId: return1.id,
      amount: o2ReturnItem.finalLineTotal,
      reason: "Approved return completed — unworn pair received and inspected",
      providerRefundId: "re_dev_kf_order2_item2",
      status: RefundStatus.SUCCEEDED,
      processedAt: daysOffset(-9),
    },
  });

  // 2) APPROVED Return + BOOKED Return Shipment + PENDING Refund on Order 4B Item 1 (Converse Run Star Motion)
  const o4Durban = ordersByKey.order4.sellerOrdersBySlug["durban-sole-exchange"];
  const o4ReturnItem = o4Durban.items[0];
  let return2 = await prisma.returnRequest.findFirst({
    where: {
      orderItemId: o4ReturnItem.id,
      userId: buyersByKey.ayesha.user.id,
    },
  });
  if (!return2) {
    return2 = await prisma.returnRequest.create({
      data: {
        orderItemId: o4ReturnItem.id,
        userId: buyersByKey.ayesha.user.id,
        quantity: 1,
        reason: "Ordered wrong UK size",
        description:
          "Meant to select UK 6 instead of UK 7. Pair is completely unworn in original packaging.",
        status: ReturnStatus.APPROVED,
        requestedAt: daysOffset(-2),
      },
    });
  }

  const return2Tracking = "RAM-RET-261204-002";
  const existingRet2Shipment = await prisma.shipment.findFirst({
    where: { sellerOrderId: o4Durban.id, trackingNumber: return2Tracking },
  });
  if (!existingRet2Shipment) {
    await prisma.shipment.create({
      data: {
        sellerOrderId: o4Durban.id,
        returnRequestId: return2.id,
        type: ShipmentType.RETURN,
        status: ShipmentStatus.BOOKED,
        courierName: "RAM Hand-to-Hand Couriers",
        trackingNumber: return2Tracking,
        trackingUrl: `https://tracking.kickflow-dev.example.com/${return2Tracking}`,
        collectionAddressSnapshot: formatAddressSnapshot(
          buyersByKey.ayesha.user.name,
          buyersByKey.ayesha.addresses[0],
        ),
        deliveryAddressSnapshot: formatSellerCollectionSnapshot(
          sellersBySlug["durban-sole-exchange"],
        ),
        courierCost: 65,
        bookedAt: daysOffset(-1),
        estimatedDeliveryAt: daysOffset(2),
      },
    });
  }

  await prisma.refund.upsert({
    where: { providerRefundId: "re_dev_kf_order4_item2_pending" },
    update: {},
    create: {
      orderId: ordersByKey.order4.order.id,
      sellerOrderId: o4Durban.id,
      orderItemId: o4ReturnItem.id,
      returnRequestId: return2.id,
      amount: o4ReturnItem.finalLineTotal,
      reason: "Pending receipt and inspection of approved return shipment",
      providerRefundId: "re_dev_kf_order4_item2_pending",
      status: RefundStatus.PENDING,
    },
  });

  // 3) REJECTED Return on Order 5A Item 2 (AF1 Cream — worn outdoors, outside policy)
  const o5RejectedItem = o5Sole.items[1];
  const existingReturn3 = await prisma.returnRequest.findFirst({
    where: {
      orderItemId: o5RejectedItem.id,
      userId: buyersByKey.nomfundo.user.id,
    },
  });
  if (!existingReturn3) {
    await prisma.returnRequest.create({
      data: {
        orderItemId: o5RejectedItem.id,
        userId: buyersByKey.nomfundo.user.id,
        quantity: 1,
        reason: "Changed mind after outdoor wear",
        description:
          "Wore the cream pair once to a weekend event and decided to keep only the White/Silver pair.",
        status: ReturnStatus.REJECTED,
        requestedAt: daysOffset(-7),
        completedAt: daysOffset(-6),
      },
    });
  }

  // ------------------------------------------------------------------
  // Disputes & Dispute Evidence (1 RESOLVED_SELLER + 1 OPEN)
  // ------------------------------------------------------------------
  // 1) Resolved dispute on Order 3A (Timberland Boot outer carton crease)
  const o3BootItem = o3Pretoria.items[0];
  let dispute1 = await prisma.dispute.findFirst({
    where: {
      sellerOrderId: o3Pretoria.id,
      userId: buyersByKey.pieter.user.id,
      orderItemId: o3BootItem.id,
    },
  });
  if (!dispute1) {
    dispute1 = await prisma.dispute.create({
      data: {
        sellerOrderId: o3Pretoria.id,
        userId: buyersByKey.pieter.user.id,
        orderItemId: o3BootItem.id,
        reason: "Damaged outer shipping box on arrival",
        description:
          "Outer courier parcel had a dent on one corner; wanted confirmation boots were not factory seconds.",
        status: DisputeStatus.RESOLVED_SELLER,
        resolution:
          "Photo review confirmed the boots and inner Timberland box were completely undamaged and authentic. Payout released to seller.",
        resolvedAt: daysOffset(-12),
        closedAt: daysOffset(-12),
      },
    });
  }

  await prisma.disputeEvidence.upsert({
    where: { storageKey: "kickflow/disputes/order3/outer-carton-photo-1.jpg" },
    update: {},
    create: {
      disputeId: dispute1.id,
      storageKey: "kickflow/disputes/order3/outer-carton-photo-1.jpg",
      fileName: "outer-carton-corner.jpg",
      contentType: "image/jpeg",
      fileSize: 482190,
    },
  });

  // 2) Open dispute on Order 4A (Jozi Heat Supply — Nike Air Max TL Black midsole scuff; payoutOnHold: true)
  const o4Jozi = ordersByKey.order4.sellerOrdersBySlug["jozi-heat-supply"];
  const o4DisputeItem = o4Jozi.items[0];
  let dispute2 = await prisma.dispute.findFirst({
    where: {
      sellerOrderId: o4Jozi.id,
      userId: buyersByKey.ayesha.user.id,
      orderItemId: o4DisputeItem.id,
    },
  });
  if (!dispute2) {
    dispute2 = await prisma.dispute.create({
      data: {
        sellerOrderId: o4Jozi.id,
        userId: buyersByKey.ayesha.user.id,
        orderItemId: o4DisputeItem.id,
        reason: "Visible scuff mark on left midsole",
        description:
          "Received the all-black Nike Air Max TL with a noticeable white scuff along the outer left midsole despite being listed as brand new.",
        status: DisputeStatus.OPEN,
      },
    });
  }

  await prisma.disputeEvidence.upsert({
    where: { storageKey: "kickflow/disputes/order4/midsole-scuff-closeup.jpg" },
    update: {},
    create: {
      disputeId: dispute2.id,
      storageKey: "kickflow/disputes/order4/midsole-scuff-closeup.jpg",
      fileName: "left-midsole-scuff.jpg",
      contentType: "image/jpeg",
      fileSize: 615420,
    },
  });
  await prisma.disputeEvidence.upsert({
    where: { storageKey: "kickflow/disputes/order4/box-label-check.jpg" },
    update: {},
    create: {
      disputeId: dispute2.id,
      storageKey: "kickflow/disputes/order4/box-label-check.jpg",
      fileName: "box-sku-label.jpg",
      contentType: "image/jpeg",
      fileSize: 394810,
    },
  });

  // ------------------------------------------------------------------
  // Seller Payouts & Payout Allocations (strictly eligible, non-held, non-refunded DELIVERED orders)
  // ------------------------------------------------------------------
  const payoutSpecs = [
    {
      idempotencyKey: "seed-payout-sole-district-01",
      providerPayoutId: "po_dev_sole_district_01",
      sellerSlug: "sole-district",
      status: PayoutStatus.PAID,
      scheduledAt: daysOffset(-6),
      initiatedAt: daysOffset(-6),
      paidAt: daysOffset(-5),
      sellerOrders: [o1Sole, o3Sole],
    },
    {
      idempotencyKey: "seed-payout-sole-district-02",
      providerPayoutId: "po_dev_sole_district_02",
      sellerSlug: "sole-district",
      status: PayoutStatus.PENDING,
      scheduledAt: daysOffset(1),
      initiatedAt: null,
      paidAt: null,
      sellerOrders: [o5Sole],
    },
    {
      idempotencyKey: "seed-payout-durban-sole-01",
      providerPayoutId: "po_dev_durban_sole_01",
      sellerSlug: "durban-sole-exchange",
      status: PayoutStatus.PAID,
      scheduledAt: daysOffset(-8),
      initiatedAt: daysOffset(-8),
      paidAt: daysOffset(-7),
      sellerOrders: [o1Durban],
    },
    {
      idempotencyKey: "seed-payout-pretoria-trail-01",
      providerPayoutId: "po_dev_pretoria_trail_01",
      sellerSlug: "pretoria-trail-vault",
      status: PayoutStatus.PAID,
      scheduledAt: daysOffset(-6),
      initiatedAt: daysOffset(-6),
      paidAt: daysOffset(-5),
      sellerOrders: [o3Pretoria],
    },
    {
      idempotencyKey: "seed-payout-cape-kicks-01",
      providerPayoutId: "po_dev_cape_kicks_01",
      sellerSlug: "cape-kicks-collective",
      status: PayoutStatus.PAID,
      scheduledAt: daysOffset(-1),
      initiatedAt: daysOffset(-1),
      paidAt: daysOffset(0),
      sellerOrders: [o5Cape],
    },
  ];

  for (const spec of payoutSpecs) {
    const existingPayout = await prisma.sellerPayout.findUnique({
      where: { idempotencyKey: spec.idempotencyKey },
    });
    if (existingPayout) continue;

    // Guard: never pay out held, non-delivered, or unpaid seller orders.
    for (const so of spec.sellerOrders) {
      if (so.status !== OrderStatus.DELIVERED || so.payoutOnHold) {
        throw new Error(
          `Payout integrity error: SellerOrder ${so.id} is not eligible for payout.`,
        );
      }
    }

    const totalNetCents = spec.sellerOrders.reduce(
      (sum, so) => sum + toCents(so.sellerNetAmount),
      0,
    );

    await prisma.$transaction(
      async (tx) => {
        await tx.sellerPayout.create({
          data: {
            sellerId: sellersBySlug[spec.sellerSlug].id,
            amount: fromCents(totalNetCents),
            currency: "ZAR",
            provider: "dev-eft-settlement-sandbox",
            providerPayoutId: spec.providerPayoutId,
            idempotencyKey: spec.idempotencyKey,
            status: spec.status,
            scheduledAt: spec.scheduledAt,
            initiatedAt: spec.initiatedAt,
            paidAt: spec.paidAt,
            allocations: {
              create: spec.sellerOrders.map((so) => ({
                sellerOrderId: so.id,
                amount: so.sellerNetAmount,
              })),
            },
          },
        });
      },
      { timeout: 30000 },
    );
  }

  // ------------------------------------------------------------------
  // Event-grounded Notifications & Seller Product Requests
  // ------------------------------------------------------------------
  const notificationsSpec = [
    {
      userId: buyersByKey.lerato.user.id,
      type: NotificationType.ORDER_UPDATE,
      title: "Order delivered by The Courier Guy",
      message: `Your order #${ordersByKey.order1.order.id} (Nike Air Max TL Grey/Orange & Converse Chuck 70 Navy) has been delivered.`,
      metadata: { orderId: ordersByKey.order1.order.id },
      readAt: daysOffset(-16),
    },
    {
      userId: buyersByKey.mpho.user.id,
      type: NotificationType.PAYMENT_UPDATE,
      title: "Return refund processed",
      message: `Your refund of R${Number(o2ReturnItem.finalLineTotal).toFixed(2)} for Nike Air Force 1 LV8 Tech (Order #${ordersByKey.order2.order.id}) succeeded.`,
      metadata: { orderId: ordersByKey.order2.order.id, returnRequestId: return1.id },
      readAt: daysOffset(-8),
    },
    {
      userId: buyersByKey.devon.user.id,
      type: NotificationType.ORDER_UPDATE,
      title: "Your Timberland order is in transit",
      message: `The Courier Guy collected your Timberland GreenStride Motion 6 Mid Sneakers (Tracking: TCG-DEV-261206-001).`,
      metadata: { orderId: ordersByKey.order6.order.id, trackingNumber: "TCG-DEV-261206-001" },
      readAt: null,
    },
    {
      userId: buyersByKey.devon.user.id,
      type: NotificationType.PAYMENT_UPDATE,
      title: "Payment failed for Order #" + ordersByKey.order7.order.id,
      message: "Your payment authorization was declined and the order has been cancelled. No funds were captured.",
      metadata: { orderId: ordersByKey.order7.order.id },
      readAt: daysOffset(-5),
    },
    {
      userId: buyersByKey.pieter.user.id,
      type: NotificationType.PRICE_DROP,
      title: "15% off on your wishlisted Timberland GreenStride",
      message: "Pretoria Trail & Vault reduced Timberland GreenStride Motion 6 Mid Sneakers by 15%.",
      metadata: { productId: listingsBySlug["timberland-greenstride-motion-6-mid-black-grey"].product.id },
      readAt: null,
    },
    {
      userId: buyersByKey.ayesha.user.id,
      type: NotificationType.PROMOTION,
      title: "Use CHUCK150 at Durban Sole Exchange",
      message: "Save R150 on qualifying Converse orders over R1,700 from Durban Sole Exchange.",
      metadata: { couponCode: "CHUCK150" },
      readAt: daysOffset(-9),
    },
    {
      userId: sellerUsersBySlug["sole-district"].id,
      type: NotificationType.SELLER_UPDATE,
      title: "Settlement payout completed",
      message: "Your KickFlow payout of R4,799.87 covering 2 delivered orders has been paid to your settlement account.",
      metadata: { providerPayoutId: "po_dev_sole_district_01" },
      readAt: daysOffset(-4),
    },
    {
      userId: sellerUsersBySlug["jozi-heat-supply"].id,
      type: NotificationType.GENERAL,
      title: "Dispute opened — payout placed on hold",
      message: `A buyer opened a dispute on Order #${ordersByKey.order4.order.id} (Nike Air Max TL Black). Payout is temporarily on hold pending review.`,
      metadata: { orderId: ordersByKey.order4.order.id, disputeId: dispute2.id },
      readAt: null,
    },
  ];

  for (const notif of notificationsSpec) {
    const existing = await prisma.notification.findFirst({
      where: {
        userId: notif.userId,
        type: notif.type,
        title: notif.title,
      },
    });
    if (!existing) {
      await prisma.notification.create({ data: notif });
    }
  }

  const productRequestsSpec = [
    {
      sellerSlug: "sole-district",
      requestedName: "Nike Air Max 95 Essential",
      requestedBrand: "Nike",
      requestedCategory: "Sneakers",
      requestedModelNumber: null,
      description:
        "Requesting catalogue entry for the Nike Air Max 95 Essential ahead of our upcoming Johannesburg winter drop.",
      status: ProductRequestStatus.PENDING,
      adminNotes: null,
      reviewedAt: null,
    },
    {
      sellerSlug: "pretoria-trail-vault",
      requestedName: "Timberland 6-Inch Premium Boot",
      requestedBrand: "Timberland",
      requestedCategory: "Boots",
      requestedModelNumber: null,
      description:
        "Classic beige waterproof nubuck 6-Inch boot for the Pretoria Trail & Vault autumn/winter range.",
      status: ProductRequestStatus.APPROVED,
      adminNotes:
        "Approved by catalogue team and added to canonical KickFlow Product table.",
      reviewedAt: daysOffset(-30),
    },
    {
      sellerSlug: "jozi-heat-supply",
      requestedName: "Street Runner X Replica",
      requestedBrand: "Unverified Label",
      requestedCategory: "Sneakers",
      requestedModelNumber: null,
      description: "Unbranded retro-style runner batch.",
      status: ProductRequestStatus.REJECTED,
      adminNotes:
        "Rejected: KickFlow requires verified brand authenticity documentation for all catalogue additions.",
      reviewedAt: daysOffset(-12),
    },
  ];

  for (const req of productRequestsSpec) {
    const seller = sellersBySlug[req.sellerSlug];
    const user = sellerUsersBySlug[req.sellerSlug];
    const existing = await prisma.productRequest.findFirst({
      where: {
        sellerId: seller.id,
        requestedName: req.requestedName,
      },
    });
    if (!existing) {
      await prisma.productRequest.create({
        data: {
          userId: user.id,
          sellerId: seller.id,
          requestedName: req.requestedName,
          requestedBrand: req.requestedBrand,
          requestedCategory: req.requestedCategory,
          requestedModelNumber: req.requestedModelNumber,
          description: req.description,
          status: req.status,
          adminNotes: req.adminNotes,
          reviewedAt: req.reviewedAt,
        },
      });
    }
  }

  return ordersByKey;
}

async function logAllModelCounts() {
  const entries = [
    ["User", () => prisma.user.count()],
    ["Seller", () => prisma.seller.count()],
    ["Product", () => prisma.product.count()],
    ["ProductColorway", () => prisma.productColorway.count()],
    ["Listing", () => prisma.listing.count()],
    ["ListingColorway", () => prisma.listingColorway.count()],
    ["Inventory", () => prisma.inventory.count()],
    ["ListingImage", () => prisma.listingImage.count()],
    ["ListingAdditionalImage", () => prisma.listingAdditionalImage.count()],
    ["ListingVideo", () => prisma.listingVideo.count()],
    ["ProductReview", () => prisma.productReview.count()],
    ["SellerReview", () => prisma.sellerReview.count()],
    ["Cart", () => prisma.cart.count()],
    ["CartItems", () => prisma.cartItems.count()],
    ["Address", () => prisma.address.count()],
    ["Order", () => prisma.order.count()],
    ["SellerOrder", () => prisma.sellerOrder.count()],
    ["OrderItems", () => prisma.orderItems.count()],
    ["Coupon", () => prisma.coupon.count()],
    ["CouponListing", () => prisma.couponListing.count()],
    ["CouponRedemption", () => prisma.couponRedemption.count()],
    ["Payment", () => prisma.payment.count()],
    ["PaymentAllocation", () => prisma.paymentAllocation.count()],
    ["SellerPlan", () => prisma.sellerPlan.count()],
    ["SellerSubscription", () => prisma.sellerSubscription.count()],
    ["SubscriptionPayment", () => prisma.subscriptionPayment.count()],
    ["SellerPayout", () => prisma.sellerPayout.count()],
    ["PayoutAllocation", () => prisma.payoutAllocation.count()],
    ["ListingBoost", () => prisma.listingBoost.count()],
    ["BundleDiscount", () => prisma.bundleDiscount.count()],
    ["BundleDiscountListing", () => prisma.bundleDiscountListing.count()],
    ["Shipment", () => prisma.shipment.count()],
    ["ReturnRequest", () => prisma.returnRequest.count()],
    ["Refund", () => prisma.refund.count()],
    ["Dispute", () => prisma.dispute.count()],
    ["DisputeEvidence", () => prisma.disputeEvidence.count()],
    ["WishlistItem", () => prisma.wishlistItem.count()],
    ["Notification", () => prisma.notification.count()],
    ["ProductRequest", () => prisma.productRequest.count()],
  ];

  const counts = {};
  for (let i = 0; i < entries.length; i += 8) {
    const chunk = entries.slice(i, i + 8);
    const results = await Promise.all(chunk.map(([, fn]) => fn()));
    chunk.forEach(([name], idx) => {
      counts[name] = results[idx];
    });
  }

  console.log("\n=== KickFlow Database Record Counts (All 39 Models) ===");
  for (const [model, count] of Object.entries(counts)) {
    console.log(`  ${model.padEnd(24)} ${count}`);
  }
  return counts;
}

function formatAngleTitle(angle) {
  return String(angle ?? "view")
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

async function seedMultiColorwayCatalogueModels(sellersBySlug) {
  // 1. Batch-seed the 10 canonical Products (preserving modelNumber = modelPrefix).
  const existingProducts = await prisma.product.findMany();
  const productsByKey = new Map(
    existingProducts.map((p) => [`${p.brand}::${p.name}`, p]),
  );

  const missingProducts = [];
  for (const entry of SUPPLIED_CATALOGUE_MODELS) {
    const key = `${entry.brand}::${entry.model}`;
    if (!productsByKey.has(key)) {
      missingProducts.push({
        name: entry.model,
        brand: entry.brand,
        category: entry.category,
        modelNumber: entry.modelPrefix ?? null,
        description: entry.description,
      });
    }
  }

  if (missingProducts.length) {
    await prisma.product.createMany({ data: missingProducts });
    const refreshed = await prisma.product.findMany();
    for (const p of refreshed) {
      productsByKey.set(`${p.brand}::${p.name}`, p);
    }
  }

  // Ensure existing records for these models retain their supplied modelPrefix.
  const modelUpdates = SUPPLIED_CATALOGUE_MODELS.map((entry) => {
    const product = productsByKey.get(`${entry.brand}::${entry.model}`);
    if (product && entry.modelPrefix && product.modelNumber !== entry.modelPrefix) {
      return prisma.product.update({
        where: { id: product.id },
        data: { modelNumber: entry.modelPrefix },
      });
    }
    return null;
  }).filter(Boolean);
  if (modelUpdates.length) await Promise.all(modelUpdates);

  // 2. Batch-seed all 100 ProductColorways across the 10 models.
  const colorwayRows = SUPPLIED_CATALOGUE_MODELS.flatMap((entry) => {
    const product = productsByKey.get(`${entry.brand}::${entry.model}`);
    return entry.colorways.map((cw) => ({
      productId: product.id,
      name: cw.name,
      color: cw.color,
      colorHex: cw.colorHex,
    }));
  });
  await prisma.productColorway.createMany({
    data: colorwayRows,
    skipDuplicates: true,
  });

  const modelProductIds = SUPPLIED_CATALOGUE_MODELS.map(
    (entry) => productsByKey.get(`${entry.brand}::${entry.model}`).id,
  );
  const modelColorways = await prisma.productColorway.findMany({
    where: { productId: { in: modelProductIds } },
  });
  const cwByProductAndName = new Map(
    modelColorways.map((cw) => [`${cw.productId}::${cw.name}`, cw]),
  );

  // 3. Upsert/create the 10 primary multi-colourway Listings + 2 competing Jozi Heat Supply listings.
  const existingListings = await prisma.listing.findMany({
    where: { productId: { in: modelProductIds } },
    include: { colorways: { include: { productColorway: true } } },
  });
  const findModelListing = (sellerId, productId, colorwayNames) => {
    const targetNames = new Set(colorwayNames);
    return existingListings.find(
      (l) =>
        l.sellerId === sellerId &&
        l.productId === productId &&
        l.colorways.some((c) => targetNames.has(c.productColorway.name)),
    );
  };

  const modelBySlug = new Map(SUPPLIED_CATALOGUE_MODELS.map((m) => [m.slug, m]));
  const combinedListingSpecs = [
    ...SUPPLIED_CATALOGUE_MODELS.map((m) => ({
      slug: m.slug,
      sourceModel: m,
      seller: sellersBySlug[m.sellerSlug],
      price: m.basePrice,
      description: m.description,
      colorwayNames: m.colorways.map((cw) => cw.name),
      stockPerColorway: m.stockPerColorway,
      isCompeting: false,
    })),
    ...COMPETING_CATALOGUE_MODEL_LISTINGS.map((c) => {
      const sourceModel = modelBySlug.get(c.sourceSlug);
      return {
        slug: c.slug,
        sourceModel,
        seller: sellersBySlug[c.sellerSlug],
        price: c.price,
        description: c.description,
        colorwayNames: c.colorwayNames,
        stockPerColorway: c.stockPerColorway,
        isCompeting: true,
      };
    }),
  ];

  const resolvedListings = [];
  for (let i = 0; i < combinedListingSpecs.length; i += 6) {
    const chunk = combinedListingSpecs.slice(i, i + 6);
    const chunkResults = await Promise.all(
      chunk.map(async (spec) => {
        const product = productsByKey.get(
          `${spec.sourceModel.brand}::${spec.sourceModel.model}`,
        );
        const existing = findModelListing(
          spec.seller.id,
          product.id,
          spec.colorwayNames,
        );
        const listingMeta = deriveListingMetadata(
          spec.seller.storeSlug,
          spec.sourceModel.brand,
          spec.sourceModel.category,
        );
        const data = {
          price: spec.price,
          description: spec.description,
          conditionNotes: listingMeta.conditionNotes,
          sizingNotes: listingMeta.sizingNotes,
          boxIncluded: listingMeta.boxIncluded,
          sale: false,
          discount: 0,
          saleStartsAt: null,
          saleEndsAt: null,
          status: ListingStatus.ACTIVE,
        };
        const listing = existing
          ? await prisma.listing.update({ where: { id: existing.id }, data })
          : await prisma.listing.create({
              data: {
                sellerId: spec.seller.id,
                productId: product.id,
                ...data,
              },
            });
        return { spec, product, listing };
      }),
    );
    resolvedListings.push(...chunkResults);
  }

  // 4. Batch-create all ListingColorway records (100 primary + 6 competing = 106).
  const lcRows = resolvedListings.flatMap(({ spec, product, listing }) =>
    spec.colorwayNames.map((cwName) => ({
      listingId: listing.id,
      productColorwayId: cwByProductAndName.get(`${product.id}::${cwName}`).id,
    })),
  );
  await prisma.listingColorway.createMany({
    data: lcRows,
    skipDuplicates: true,
  });

  const resolvedListingIds = resolvedListings.map((r) => r.listing.id);
  const allLCs = await prisma.listingColorway.findMany({
    where: { listingId: { in: resolvedListingIds } },
  });
  const lcByKey = new Map(
    allLCs.map((lc) => [`${lc.listingId}::${lc.productColorwayId}`, lc]),
  );

  // 5. Batch-create Inventory (UK 6-12 per colourway) and ordered ListingImages (on hero colourway).
  const inventoryRows = [];
  const imageRows = [];

  for (const { spec, product, listing } of resolvedListings) {
    spec.colorwayNames.forEach((cwName, cwIdx) => {
      const pcw = cwByProductAndName.get(`${product.id}::${cwName}`);
      const lc = lcByKey.get(`${listing.id}::${pcw.id}`);

      for (const { size, quantity } of distributeInventory(
        DEFAULT_UK_SIZES,
        spec.stockPerColorway,
      )) {
        inventoryRows.push({
          listingColorwayId: lc.id,
          size,
          quantity,
        });
      }

      // Attach angle photography to the hero colourway (index 0) so each listing carries its full angle gallery without duplicating URLs 10x.
      if (cwIdx === 0) {
        spec.sourceModel.angles.forEach((angleObj, angleIdx) => {
          const isMain = angleIdx === 0;
          const url = angleObj.url;
          const contentType = url.includes(".webp")
            ? "image/webp"
            : url.includes(".png")
              ? "image/png"
              : "image/jpeg";
          const angleLabel = formatAngleTitle(angleObj.angle);
          imageRows.push({
            listingColorwayId: lc.id,
            storageKey: `kickflow/catalogue/${spec.seller.storeSlug}/${spec.slug}/${angleIdx + 1}-${angleObj.angle}`,
            url,
            title: `${spec.sourceModel.brand} ${spec.sourceModel.model} (${cwName}) — ${angleLabel}`,
            altText: `${spec.sourceModel.brand} ${spec.sourceModel.model} ${cwName} ${angleLabel.toLowerCase()}`,
            type: isMain ? ListingImageType.MAIN : ListingImageType.DETAIL,
            sortOrder: angleIdx,
            contentType,
          });
        });
      }
    });
  }

  await prisma.inventory.createMany({
    data: inventoryRows,
    skipDuplicates: true,
  });
  await prisma.listingImage.createMany({
    data: imageRows,
    skipDuplicates: true,
  });
}

async function main() {
  const startedAt = Date.now();
  const elapsed = () => `${((Date.now() - startedAt) / 1000).toFixed(1)}s`;
  console.log("Starting KickFlow comprehensive database seed...");

  await cleanupPreviousMinimalStubSeed();
  await consolidateDuplicateCatalogProducts();
  console.log(`[1/8] Checked prior minimal stub records & consolidated duplicate products (${elapsed()})`);

  const passwordHash = await bcrypt.hash(DEV_SYNTHETIC_PASSWORD, 10);
  const plansByCode = await seedSellerPlans();
  console.log(`[2/8] Seeded seller plans (${elapsed()})`);

  const {
    sellersBySlug,
    sellerUsersBySlug,
    sellerCommissionBySlug,
    buyersByKey,
  } = await seedUsersSellersAndSubscriptions(passwordHash, plansByCode);
  console.log(`[3/8] Seeded admin, sellers, subscriptions, buyers & addresses (${elapsed()})`);

  const { listingsBySlug } = await seedCatalogueListingsAndMedia(sellersBySlug);
  console.log(`[4/8] Seeded 55 sneaker entries, listings, inventory & media (${elapsed()})`);

  await seedMultiColorwayCatalogueModels(sellersBySlug);
  console.log(`[5/8] Seeded 10 multi-colourway catalogue models, 100 colourways & angle galleries (${elapsed()})`);

  const { couponsByCode } = await seedCouponsBundlesAndBoosts(
    sellersBySlug,
    listingsBySlug,
  );
  console.log(`[6/8] Seeded coupons, bundles & listing boosts (${elapsed()})`);

  await seedCartsAndWishlists(buyersByKey, listingsBySlug);
  console.log(`[7/8] Seeded shopping carts & wishlists (${elapsed()})`);

  await seedOrdersAndPostPurchaseWorkflows(
    buyersByKey,
    sellersBySlug,
    sellerUsersBySlug,
    sellerCommissionBySlug,
    listingsBySlug,
    couponsByCode,
  );
  console.log(`[8/8] Seeded orders, payments, shipments, reviews, returns, refunds, disputes, payouts & notifications (${elapsed()})`);

  await logAllModelCounts();
  console.log(`\nKickFlow seed completed successfully in ${elapsed()}!`);
}

main()
  .catch((error) => {
    console.error("KickFlow seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
