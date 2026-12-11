import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import {
  COMPETING_SELLER_LISTINGS,
  SUPPLIED_SNEAKERS,
} from "./seed-data/sneakers.mjs";
import {
  COMPETING_CATALOGUE_MODEL_LISTINGS,
  SUPPLIED_CATALOGUE_MODELS,
} from "./seed-data/catalogue-models.mjs";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

function toCents(value) {
  return Math.round(Number(value) * 100);
}

async function verify() {
  const failures = [];
  const checks = [];

  const pass = (label, detail = "") =>
    checks.push({ status: "PASS", label, detail });
  const fail = (label, detail) => {
    checks.push({ status: "FAIL", label, detail });
    failures.push(`${label}: ${detail}`);
  };

  // 1. Verify existing developer user untouched & synthetic users use @example.com with valid bcrypt passwords
  const users = await prisma.user.findMany();
  const realDevUser = users.find((u) => u.email === "ndzaloken25@gmail.com");
  if (realDevUser) {
    pass("Existing dev user preserved", `User #${realDevUser.id} (${realDevUser.email})`);
  } else {
    fail("Existing dev user preserved", "ndzaloken25@gmail.com not found");
  }

  const syntheticUsers = users.filter((u) => u.email !== "ndzaloken25@gmail.com");
  const badDomainUsers = syntheticUsers.filter((u) => !u.email.endsWith(".example.com") && !u.email.endsWith("@example.com"));
  if (badDomainUsers.length === 0 && syntheticUsers.length === 12) {
    pass("Synthetic user domains & count", `${syntheticUsers.length} synthetic users (1 admin, 5 sellers, 6 buyers) all use example.com`);
  } else {
    fail("Synthetic user domains & count", `count=${syntheticUsers.length}, badDomains=${badDomainUsers.map((u) => u.email).join(",")}`);
  }

  const passwordCheckSample = await bcrypt.compare("KickFlowDev!2026", syntheticUsers[0]?.password ?? "");
  if (passwordCheckSample && syntheticUsers.every((u) => typeof u.password === "string" && u.password.startsWith("$2"))) {
    pass("Bcrypt synthetic password hashes", "All synthetic users have valid bcrypt hashes compatible with NextAuth Credentials");
  } else {
    fail("Bcrypt synthetic password hashes", "One or more synthetic users missing valid bcrypt password hash");
  }

  // 2. Verify canonical Product & ProductColorway normalization against both supplied datasets
  const products = await prisma.product.findMany({ include: { colorways: true } });
  const expectedProductKeys = new Set([
    ...SUPPLIED_SNEAKERS.map((s) => `${s.brand}::${s.name}`),
    ...SUPPLIED_CATALOGUE_MODELS.map((m) => `${m.brand}::${m.model}`),
  ]);
  if (products.length === expectedProductKeys.size) {
    pass("Canonical Product deduplication", `${products.length} unique products matching ${SUPPLIED_SNEAKERS.length} sneaker entries + ${SUPPLIED_CATALOGUE_MODELS.length} multi-colourway models`);
  } else {
    fail("Canonical Product deduplication", `Expected ${expectedProductKeys.size} products, found ${products.length}`);
  }

  const expectedModelNumberByKey = new Map(
    SUPPLIED_CATALOGUE_MODELS.map((m) => [`${m.brand}::${m.model}`, m.modelPrefix]),
  );
  const badModelNumbers = products.filter((p) => {
    const expected = expectedModelNumberByKey.get(`${p.brand}::${p.name}`) ?? null;
    return p.modelNumber !== expected;
  });
  if (badModelNumbers.length === 0) {
    pass("Model numbers match supplied data", `${SUPPLIED_CATALOGUE_MODELS.length} products preserve supplied modelPrefix; ${products.length - SUPPLIED_CATALOGUE_MODELS.length} keep modelNumber = null`);
  } else {
    fail("Model numbers match supplied data", `${badModelNumbers.length} products have unexpected modelNumber`);
  }

  const expectedColorwayCount =
    SUPPLIED_SNEAKERS.length +
    SUPPLIED_CATALOGUE_MODELS.reduce((sum, m) => sum + m.colorways.length, 0);
  const totalColorways = products.reduce((sum, p) => sum + p.colorways.length, 0);
  if (totalColorways === expectedColorwayCount) {
    pass("ProductColorway completeness", `${totalColorways} colourways properly grouped under parent products`);
  } else {
    fail("ProductColorway completeness", `Expected ${expectedColorwayCount}, found ${totalColorways}`);
  }

  // 3. Verify supplied sneaker prices, sales, discounts, stock totals, sizes, and images on primary listings
  const listings = await prisma.listing.findMany({
    include: {
      seller: true,
      product: true,
      colorways: {
        include: {
          productColorway: true,
          inventory: true,
          images: true,
        },
      },
    },
  });

  let primaryMatches = 0;
  let stockMismatches = [];
  let imageMismatches = [];
  let negativeInventory = 0;
  let zeroStockActive = 0;

  for (const l of listings) {
    const lc = l.colorways[0];
    const totalQty = lc ? lc.inventory.reduce((s, i) => s + i.quantity, 0) : 0;
    if (lc && lc.inventory.some((i) => i.quantity < 0)) negativeInventory += 1;
    if (l.status === "ACTIVE" && totalQty === 0) zeroStockActive += 1;
  }

  for (const shoe of SUPPLIED_SNEAKERS) {
    const match = listings.find(
      (l) =>
        l.seller.storeSlug === shoe.sellerSlug &&
        l.product.brand === shoe.brand &&
        l.product.name === shoe.name &&
        l.colorways.some((c) => c.productColorway.name === shoe.color),
    );
    if (!match) {
      stockMismatches.push(`Missing primary listing for ${shoe.slug}`);
      continue;
    }
    const lc = match.colorways[0];
    const totalQty = lc.inventory.reduce((s, i) => s + i.quantity, 0);
    const hasAllSizes = shoe.size.every((sz) => lc.inventory.some((i) => Number(i.size) === sz));
    const mainCount = lc.images.filter((i) => i.type === "MAIN").length;
    const priceMatch = Number(match.price) === shoe.price && match.sale === shoe.sale && match.discount === shoe.discount;

    if (!priceMatch || !hasAllSizes || totalQty !== shoe.numRemaining) {
      stockMismatches.push(`${shoe.slug}: qty=${totalQty}/${shoe.numRemaining}, priceMatch=${priceMatch}, allSizes=${hasAllSizes}`);
    } else if (lc.images.length !== shoe.image.length || mainCount !== 1) {
      imageMismatches.push(`${shoe.slug}: imgs=${lc.images.length}/${shoe.image.length}, mainCount=${mainCount}`);
    } else {
      primaryMatches += 1;
    }
  }

  if (primaryMatches === SUPPLIED_SNEAKERS.length && negativeInventory === 0 && zeroStockActive === 0) {
    pass("Primary listings, inventory & media fidelity", `All ${primaryMatches}/${SUPPLIED_SNEAKERS.length} supplied sneakers match price, sale, discount, 7 sizes, exact numRemaining sum, and MAIN+DETAIL images`);
  } else {
    fail("Primary listings, inventory & media fidelity", `matched=${primaryMatches}/${SUPPLIED_SNEAKERS.length}, negInv=${negativeInventory}, zeroActive=${zeroStockActive}, stockErrs=${stockMismatches.join("; ")}, imgErrs=${imageMismatches.join("; ")}`);
  }

  // Multi-colourway catalogue models fidelity check
  let modelMatches = 0;
  const modelErrs = [];
  for (const model of SUPPLIED_CATALOGUE_MODELS) {
    const expectedNames = new Set(model.colorways.map((cw) => cw.name));
    const match = listings.find(
      (l) =>
        l.seller.storeSlug === model.sellerSlug &&
        l.product.brand === model.brand &&
        l.product.name === model.model &&
        l.colorways.some((c) => expectedNames.has(c.productColorway.name)),
    );
    if (!match) {
      modelErrs.push(`Missing listing for ${model.slug}`);
      continue;
    }
    const cwCount = match.colorways.length;
    const invCount = match.colorways.reduce((s, c) => s + c.inventory.length, 0);
    const imgCount = match.colorways.reduce((s, c) => s + c.images.length, 0);
    const mainCount = match.colorways.reduce((s, c) => s + c.images.filter((i) => i.type === "MAIN").length, 0);
    if (
      Number(match.price) !== model.basePrice ||
      cwCount !== model.colorways.length ||
      invCount !== model.colorways.length * 7 ||
      imgCount !== model.angles.length ||
      mainCount !== 1
    ) {
      modelErrs.push(`${model.slug}: price=${match.price}/${model.basePrice}, cw=${cwCount}/${model.colorways.length}, inv=${invCount}, img=${imgCount}/${model.angles.length}, main=${mainCount}`);
    } else {
      modelMatches += 1;
    }
  }
  if (modelMatches === SUPPLIED_CATALOGUE_MODELS.length) {
    pass("Multi-colourway catalogue models fidelity", `All ${modelMatches}/${SUPPLIED_CATALOGUE_MODELS.length} models match basePrice, 10 colourways, 70 size-inventory rows, and MAIN+DETAIL angle images`);
  } else {
    fail("Multi-colourway catalogue models fidelity", modelErrs.join("; "));
  }

  // Multi-seller shared Product check
  const expectedCompetingProducts = new Set([
    ...COMPETING_SELLER_LISTINGS.map((c) => {
      const s = SUPPLIED_SNEAKERS.find((item) => item.slug === c.sourceSlug);
      return `${s.brand}::${s.name}`;
    }),
    ...COMPETING_CATALOGUE_MODEL_LISTINGS.map((c) => {
      const m = SUPPLIED_CATALOGUE_MODELS.find((item) => item.slug === c.sourceSlug);
      return `${m.brand}::${m.model}`;
    }),
  ]);
  const multiSellerProducts = new Set(
    listings
      .filter((l) => l.seller.storeSlug === "jozi-heat-supply")
      .map((l) => l.productId),
  );
  if (multiSellerProducts.size === expectedCompetingProducts.size) {
    pass("Multi-seller shared catalogue products", `${expectedCompetingProducts.size} competing Jozi Heat Supply listings reference existing canonical Products without duplication`);
  } else {
    fail("Multi-seller shared catalogue products", `Expected ${expectedCompetingProducts.size}, found ${multiSellerProducts.size}`);
  }

  // SellerPlan maxActiveListings enforcement check
  const sellersWithPlans = await prisma.seller.findMany({
    include: {
      listings: { where: { status: "ACTIVE" } },
      subscriptions: { where: { status: "ACTIVE" }, include: { plan: true } },
    },
  });
  const planLimitViolations = sellersWithPlans.filter((s) => {
    const cap = s.subscriptions[0]?.plan?.maxActiveListings;
    return cap !== null && cap !== undefined && s.listings.length > cap;
  });
  if (planLimitViolations.length === 0) {
    pass("Seller plan listing limits", "All 5 sellers stay within their active SellerPlan maxActiveListings cap");
  } else {
    fail("Seller plan listing limits", planLimitViolations.map((s) => s.storeSlug).join(", "));
  }

  // 4. Verify CartItems quantities do not exceed available Inventory
  const cartItems = await prisma.cartItems.findMany({ include: { inventory: true } });
  const badCartItems = cartItems.filter((ci) => ci.quantity <= 0 || ci.quantity > ci.inventory.quantity);
  if (badCartItems.length === 0 && cartItems.length > 0) {
    pass("Cart inventory bounds", `All ${cartItems.length} CartItems have 1 <= quantity <= inventory.quantity`);
  } else {
    fail("Cart inventory bounds", `total=${cartItems.length}, violations=${badCartItems.length}`);
  }

  // 5. Financial & relational reconciliation across Orders, SellerOrders, OrderItems, Payments, Allocations, Coupons, Refunds, Payouts
  const orders = await prisma.order.findMany({
    include: {
      sellerOrders: {
        include: {
          seller: true,
          items: {
            include: {
              listing: true,
              inventory: { include: { listingColorway: true } },
            },
          },
          couponRedemption: true,
          shipments: true,
          refunds: true,
          payoutAllocations: true,
        },
      },
      payments: { include: { allocations: true } },
      refunds: true,
    },
  });

  const finErrors = [];
  for (const order of orders) {
    let sumSoSubtotal = 0;
    let sumSoDiscount = 0;
    let sumSoShipping = 0;
    let sumSoTotal = 0;

    for (const so of order.sellerOrders) {
      let sumItemOrig = 0;
      let sumItemDisc = 0;
      let sumItemFinal = 0;

      for (const item of so.items) {
        if (item.listing.sellerId !== so.sellerId) {
          finErrors.push(`OrderItem ${item.id} listing seller mismatch`);
        }
        if (item.inventory.listingColorway.listingId !== item.listingId) {
          finErrors.push(`OrderItem ${item.id} inventory belongs to wrong listing`);
        }
        const origLine = toCents(item.originalLineTotal);
        const disc = toCents(item.couponDiscount);
        const finalLine = toCents(item.finalLineTotal);
        if (origLine - disc !== finalLine) {
          finErrors.push(`OrderItem ${item.id} line math mismatch`);
        }
        sumItemOrig += origLine;
        sumItemDisc += disc;
        sumItemFinal += finalLine;
      }

      const soSub = toCents(so.subtotal);
      const soDisc = toCents(so.couponDiscount);
      const soShip = toCents(so.shippingAmount);
      const soTotal = toCents(so.totalPrice);
      const soComm = toCents(so.commissionAmount);
      const soNet = toCents(so.sellerNetAmount);

      if (soSub !== sumItemOrig) finErrors.push(`SellerOrder ${so.id} subtotal mismatch`);
      if (soDisc !== sumItemDisc) finErrors.push(`SellerOrder ${so.id} discount mismatch`);
      if (soSub - soDisc + soShip !== soTotal) finErrors.push(`SellerOrder ${so.id} total mismatch`);
      if (Math.round((soTotal * Number(so.commissionRate)) / 100) !== soComm) {
        finErrors.push(`SellerOrder ${so.id} commission calculation mismatch`);
      }
      if (soTotal - soComm !== soNet) finErrors.push(`SellerOrder ${so.id} sellerNetAmount mismatch`);
      if (so.couponRedemption && toCents(so.couponRedemption.discountAmount) !== soDisc) {
        finErrors.push(`SellerOrder ${so.id} couponRedemption mismatch`);
      }

      // Shipment vs order status coherence
      for (const sh of so.shipments) {
        if ((so.status === "PENDING" || so.status === "CANCELLED") && sh.status === "DELIVERED") {
          finErrors.push(`SellerOrder ${so.id} (${so.status}) has DELIVERED shipment ${sh.id}`);
        }
      }

      sumSoSubtotal += soSub;
      sumSoDiscount += soDisc;
      sumSoShipping += soShip;
      sumSoTotal += soTotal;
    }

    if (toCents(order.subtotal) !== sumSoSubtotal) finErrors.push(`Order ${order.id} subtotal mismatch`);
    if (toCents(order.discountTotal) !== sumSoDiscount) finErrors.push(`Order ${order.id} discountTotal mismatch`);
    if (toCents(order.shippingTotal) !== sumSoShipping) finErrors.push(`Order ${order.id} shippingTotal mismatch`);
    if (toCents(order.totalPrice) !== sumSoTotal) finErrors.push(`Order ${order.id} totalPrice mismatch`);

    for (const pay of order.payments) {
      const allocSum = pay.allocations.reduce((s, a) => s + toCents(a.allocatedAmount), 0);
      if (toCents(pay.amount) !== toCents(order.totalPrice)) {
        finErrors.push(`Payment ${pay.id} amount != Order ${order.id} totalPrice`);
      }
      if (allocSum !== toCents(pay.amount)) {
        finErrors.push(`Payment ${pay.id} allocations (${allocSum}) != payment amount (${toCents(pay.amount)})`);
      }
    }

    for (const refund of order.refunds) {
      if (toCents(refund.amount) > toCents(order.totalPrice)) {
        finErrors.push(`Refund ${refund.id} exceeds order total`);
      }
    }
  }

  if (finErrors.length === 0 && orders.length === 7) {
    pass("Order, payment, commission & refund reconciliation", `All ${orders.length} orders, ${orders.reduce((s, o) => s + o.sellerOrders.length, 0)} seller orders, payments, allocations, and refunds reconcile to the exact cent`);
  } else {
    fail("Order, payment, commission & refund reconciliation", finErrors.join("; "));
  }

  // 6. Verify SellerPayouts & PayoutAllocations
  const payouts = await prisma.sellerPayout.findMany({
    include: { allocations: { include: { sellerOrder: { include: { refunds: true } } } } },
  });
  const payoutErrors = [];
  for (const p of payouts) {
    const allocSum = p.allocations.reduce((s, a) => s + toCents(a.amount), 0);
    if (allocSum !== toCents(p.amount)) {
      payoutErrors.push(`Payout ${p.id} amount mismatch`);
    }
    for (const a of p.allocations) {
      if (a.sellerOrder.status !== "DELIVERED") {
        payoutErrors.push(`Payout ${p.id} includes non-DELIVERED SellerOrder ${a.sellerOrderId}`);
      }
      if (a.sellerOrder.payoutOnHold) {
        payoutErrors.push(`Payout ${p.id} includes held SellerOrder ${a.sellerOrderId}`);
      }
      if (a.sellerOrder.refunds.length > 0) {
        payoutErrors.push(`Payout ${p.id} includes refunded SellerOrder ${a.sellerOrderId}`);
      }
      if (toCents(a.amount) > toCents(a.sellerOrder.sellerNetAmount)) {
        payoutErrors.push(`PayoutAllocation ${a.id} exceeds sellerNetAmount`);
      }
    }
  }

  if (payoutErrors.length === 0 && payouts.length === 5) {
    pass("Seller payout eligibility & reconciliation", `All ${payouts.length} payouts reconcile with allocations and exclude held/cancelled/unpaid/refunded orders`);
  } else {
    fail("Seller payout eligibility & reconciliation", payoutErrors.join("; "));
  }

  // 7. Verify all ProductReviews & SellerReviews reference DELIVERED purchases and valid 1-5 ratings
  const prodReviews = await prisma.productReview.findMany({
    include: { orderItem: { include: { sellerOrder: true } } },
  });
  const sellerReviews = await prisma.sellerReview.findMany({
    include: { orderItem: { include: { sellerOrder: true } } },
  });
  const badReviews = [
    ...prodReviews.filter((r) => r.rating < 1 || r.rating > 5 || r.orderItem.sellerOrder.status !== "DELIVERED"),
    ...sellerReviews.filter((r) => r.rating < 1 || r.rating > 5 || r.orderItem.sellerOrder.status !== "DELIVERED"),
  ];
  if (badReviews.length === 0 && prodReviews.length > 0 && sellerReviews.length > 0) {
    pass("Verified purchase reviews", `${prodReviews.length} ProductReviews and ${sellerReviews.length} SellerReviews all reference DELIVERED OrderItems with 1-5 ratings`);
  } else {
    fail("Verified purchase reviews", `prod=${prodReviews.length}, seller=${sellerReviews.length}, bad=${badReviews.length}`);
  }

  console.log("\n=== KickFlow Seed Verification Report ===");
  for (const c of checks) {
    console.log(`[${c.status}] ${c.label}${c.detail ? ` — ${c.detail}` : ""}`);
  }

  if (failures.length > 0) {
    console.error(`\n${failures.length} verification check(s) FAILED.`);
    process.exitCode = 1;
  } else {
    console.log(`\nAll ${checks.length}/${checks.length} verification checks PASSED!`);
  }
}

verify()
  .catch((err) => {
    console.error("Verification script error:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
