"use client";

import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  BadgeCheck,
  Box,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  ImageOff,
  Loader2,
  LockKeyhole,
  MapPin,
  MessageCircle,
  Package,
  Send,
  ShieldCheck,
  ShoppingBag,
  Star,
  Store,
  Truck,
  X,
  ZoomIn,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  addToCart,
  getListingChatMessages,
  sendSellerMessage,
} from "@/app/_lib/actions";
import {
  formatZarPrice,
  getSneakerAccentColor,
  getSneakerPricing,
  shouldUnoptimizeImage,
  slugifySneakerName,
} from "@/app/_lib/sneaker-card-utils";
import { cn } from "@/app/_lib/utils";
import BookmarkSneaker from "./Bookmark";
import { ErrorAlert, SuccessAlert } from "./Notifications";
import SneakerCard from "./SneakerCard";
import { Button } from "./UI/button";

const TABS = ["Description", "Reviews", "Seller Details", "Authenticity & Delivery"];
const MAX_EXTRA_PHOTOS = 4;

const COLOR_WORDS = {
  red: "#dc2626", crimson: "#dc2626", burgundy: "#7f1d1d", maroon: "#7f1d1d", wine: "#881337",
  orange: "#ea580c", rust: "#b45309", clay: "#c76b45", syracuse: "#d44500",
  yellow: "#eab308", gold: "#d4a017", sunflower: "#eab308", maize: "#ffcb05", taxi: "#eab308",
  green: "#16a34a", olive: "#4d5d35", pine: "#154734", forest: "#14532d", collegiate: "#154734",
  blue: "#2563eb", navy: "#1e3a8a", royal: "#0033a0", indigo: "#312e81", obsidian: "#1d2951",
  teal: "#0d9488", unc: "#4b9cd3", halo: "#93c5fd", polar: "#7dd3fc",
  purple: "#7c3aed", violet: "#7c3aed", lilac: "#a855f7",
  pink: "#ec4899", rose: "#f43f5e",
  brown: "#78350f", tan: "#c49a6c", wheat: "#d49a3a", palomino: "#6f4e37", cacao: "#5c4033",
  beige: "#d6c3a1", sand: "#c2b280", cream: "#f5f0df", parchment: "#ece5d3", sail: "#f4efe6",
  chalk: "#f4f3ee", milk: "#f5f5f0", ecru: "#d6ccb8", bone: "#e5dec9", oatmeal: "#d6cfc2",
  white: "#f8fafc", optical: "#ffffff", cloud: "#f1f5f9",
  black: "#18181b", charcoal: "#374151", onyx: "#27272a", core: "#18181b",
  grey: "#94a3b8", gray: "#94a3b8", silver: "#cbd5e1", granite: "#71717a", pewter: "#71717a",
  fog: "#a3a7ac", ash: "#a1a1aa", shadow: "#6e7376", titanium: "#71717a",
};

function isValidImageUrl(url) {
  if (typeof url !== "string") return false;
  const trimmed = url.trim();
  return (
    trimmed.length > 0 &&
    (trimmed.startsWith("https://") ||
      trimmed.startsWith("http://") ||
      trimmed.startsWith("/"))
  );
}

function resolveWordColor(label, fallbackHex) {
  const words = String(label ?? "").toLowerCase().split(/[^a-z]+/).filter(Boolean);
  for (const word of words) {
    if (COLOR_WORDS[word]) return COLOR_WORDS[word];
  }
  return getSneakerAccentColor(label, fallbackHex);
}

function getSwatchBackground(colorway) {
  const hex =
    typeof colorway?.colorHex === "string" &&
    /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(colorway.colorHex.trim())
      ? colorway.colorHex.trim()
      : null;
  const label = String(colorway?.color || colorway?.name || "");
  if (label.includes("/")) {
    const parts = label.split("/").map((part) => part.trim()).filter(Boolean);
    if (parts.length >= 2) {
      const first = resolveWordColor(parts[0], hex);
      const last = resolveWordColor(parts[parts.length - 1], hex);
      if (first !== last) {
        return `linear-gradient(135deg, ${first} 0%, ${first} 50%, ${last} 50%, ${last} 100%)`;
      }
    }
  }
  return hex || resolveWordColor(label);
}

function isLightHex(color) {
  const match = String(color ?? "").match(/#([0-9a-f]{6}|[0-9a-f]{3})/i);
  if (!match) return false;
  let hex = match[1];
  if (hex.length === 3) hex = hex.split("").map((c) => c + c).join("");
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 > 0.72;
}

function getInitials(name) {
  const parts = String(name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "KF";
  return parts.slice(0, 2).map((part) => part[0].toUpperCase()).join("");
}

function formatReviewDate(isoDate) {
  if (!isoDate) return "";
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-ZA", { day: "numeric", month: "short", year: "numeric" });
}

function formatMessageTime(isoDate) {
  if (!isoDate) return "";
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("en-ZA", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function ProductStars({ rating, count }) {
  const value = Number(rating);
  const hasRating = Number.isFinite(value) && value > 0 && count > 0;
  return (
    <span
      className="inline-flex items-center gap-2"
      aria-label={hasRating ? `Rated ${value.toFixed(1)} out of 5` : "No reviews yet"}
    >
      <span className="flex text-(--color-brand)" aria-hidden="true">
        {Array.from({ length: 5 }, (_, index) => (
          <span key={index} className={hasRating && index < Math.round(value) ? "opacity-100" : "opacity-25"}>
            ★
          </span>
        ))}
      </span>
      <span className="text-sm font-medium text-(--color-text-secondary)">
        {hasRating ? value.toFixed(1) : "No ratings yet"}
      </span>
    </span>
  );
}

function BuyerReviewCard({ review }) {
  const formattedDate = formatReviewDate(review.createdAt);
  const initials = getInitials(review.reviewerName);

  return (
    <article className="rounded-xl border border-(--color-border) bg-(--color-background)/35 p-4">
      <div className="flex items-start gap-3">
        {review.reviewerAvatar ? (
          <div className="relative size-10 shrink-0 overflow-hidden rounded-full">
            <Image
              src={review.reviewerAvatar}
              alt={`${review.reviewerName} avatar`}
              fill
              sizes="40px"
              unoptimized
              className="object-cover"
            />
          </div>
        ) : (
          <div
            aria-hidden="true"
            className="grid size-10 shrink-0 place-items-center rounded-full bg-(--color-brand)/15 text-xs font-semibold text-(--color-brand)"
          >
            {initials}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <p className="font-medium text-(--color-text-primary)">{review.reviewerName}</p>
            {formattedDate && <span className="text-xs text-(--color-text-muted)">{formattedDate}</span>}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <span className="flex text-(--color-brand)" aria-label={`${review.rating} out of 5 stars`}>
              {Array.from({ length: 5 }, (_, index) => (
                <Star
                  key={index}
                  aria-hidden="true"
                  className={`size-3.5 ${index < review.rating ? "fill-current" : "opacity-30"}`}
                />
              ))}
            </span>
            {review.size != null && (
              <span className="rounded-full border border-(--color-border) px-2 py-0.5 text-[10px] text-(--color-text-muted)">
                UK {review.size}
              </span>
            )}
            {review.colorwayName && (
              <span className="rounded-full border border-(--color-border) px-2 py-0.5 text-[10px] text-(--color-text-muted)">
                {review.colorwayName}
              </span>
            )}
            {review.sellerStoreName && (
              <span className="rounded-full border border-(--color-border) px-2 py-0.5 text-[10px] text-(--color-text-muted)">
                {review.sellerStoreName}
              </span>
            )}
          </div>
          {review.title && (
            <p className="mt-2.5 text-sm font-semibold text-(--color-text-primary)">{review.title}</p>
          )}
          {review.comment && (
            <p className="mt-1.5 text-sm leading-6 text-(--color-text-secondary)">{review.comment}</p>
          )}
        </div>
      </div>
    </article>
  );
}

function pickRandomGalleryIndex(length, previousIndex = -1, excludeIndex = -1) {
  if (length <= 1) return 0;
  const preferred = [];
  const fallback = [];
  for (let i = 0; i < length; i += 1) {
    if (i !== previousIndex && i !== excludeIndex) preferred.push(i);
    if (i !== previousIndex) fallback.push(i);
  }
  const pool = preferred.length > 0 ? preferred : fallback;
  return pool[Math.floor(Math.random() * pool.length)];
}

export default function ProductDetailClient({ productDetail, relatedProducts = [] }) {
  const { product, colorwayGroups: rawColorwayGroups, initialColorwayId, initialListingId } = productDetail;

  // Strictly keep only colorways backed by real seller-uploaded non-empty shoe images.
  const colorwayGroups = useMemo(
    () =>
      (rawColorwayGroups ?? [])
        .map((group) => ({
          ...group,
          offers: (group.offers ?? []).filter(
            (offer) => Array.isArray(offer.images) && offer.images.some((img) => isValidImageUrl(img.url)),
          ),
        }))
        .filter((group) => group.offers.length > 0),
    [rawColorwayGroups],
  );

  const [selectedColorwayId, setSelectedColorwayId] = useState(
    () =>
      colorwayGroups.find((group) => group.productColorwayId === initialColorwayId)?.productColorwayId ??
      colorwayGroups[0]?.productColorwayId ??
      null,
  );
  const [selectedListingId, setSelectedListingId] = useState(initialListingId);
  const [activeImage, setActiveImage] = useState(0);
  const [activeTab, setActiveTab] = useState("Description");
  const [zoomOpen, setZoomOpen] = useState(false);
  const [zoomMode, setZoomMode] = useState("product");
  const [zoomIndex, setZoomIndex] = useState(0);
  const [cartBusy, setCartBusy] = useState(false);
  const [thumbnailSplitIndex, setThumbnailSplitIndex] = useState(4);
  const [randomMediaIndex, setRandomMediaIndex] = useState(null);

  // Seller chat state
  const [chatOpen, setChatOpen] = useState(false);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatSending, setChatSending] = useState(false);
  const [chatAuthenticated, setChatAuthenticated] = useState(true);
  const [chatMessages, setChatMessages] = useState([]);
  const [chatDraft, setChatDraft] = useState("");
  const chatScrollRef = useRef(null);

  const galleryMainImageRef = useRef(null);
  const thumbnailTrackRef = useRef(null);
  const touchStartX = useRef(null);
  const touchStartY = useRef(null);
  const pointerStartX = useRef(null);
  const lightboxTouchStartX = useRef(null);
  const lightboxTouchStartY = useRef(null);
  const lightboxPointerStartX = useRef(null);
  const suppressZoom = useRef(false);

  const activeColorwayGroup = useMemo(
    () =>
      colorwayGroups.find((group) => group.productColorwayId === selectedColorwayId) ??
      colorwayGroups[0] ??
      null,
    [colorwayGroups, selectedColorwayId],
  );

  const activeOffer = useMemo(
    () =>
      activeColorwayGroup?.offers.find((offer) => offer.listingId === selectedListingId) ??
      activeColorwayGroup?.offers[0] ??
      null,
    [activeColorwayGroup, selectedListingId],
  );

  // Real seller-uploaded UK sizes only (sorted ascending).
  const inventoryOptions = useMemo(
    () =>
      [...(activeOffer?.inventory ?? [])]
        .filter((inv) => Number.isFinite(Number(inv.size)) && Number(inv.size) > 0)
        .sort((left, right) => Number(left.size) - Number(right.size)),
    [activeOffer],
  );

  const firstInStockSize = useMemo(
    () =>
      inventoryOptions.find((inv) => inv.quantity > 0)?.size ??
      inventoryOptions[0]?.size ??
      null,
    [inventoryOptions],
  );

  const [selectedSize, setSelectedSize] = useState(firstInStockSize);

  const resolvedSelectedSize = useMemo(() => {
    if (selectedSize != null) {
      const stillAvailable = inventoryOptions.find(
        (inv) => inv.size === selectedSize && inv.quantity > 0,
      );
      if (stillAvailable) return stillAvailable.size;
    }
    return firstInStockSize;
  }, [firstInStockSize, inventoryOptions, selectedSize]);

  const galleryImages = useMemo(
    () => (activeOffer?.images ?? []).filter((img) => isValidImageUrl(img.url)),
    [activeOffer],
  );

  const safeActiveImage =
    galleryImages.length > 0 ? Math.min(activeImage, galleryImages.length - 1) : 0;
  const activeImageItem = galleryImages[safeActiveImage] ?? null;
  const activeImageUrl = activeImageItem?.url ?? null;

  // Pick a random gallery photo on initial client mount and refresh dynamically on every gallery/colorway/offer view switch.
  const offerMediaKey = activeOffer
    ? `${activeOffer.listingId}:${activeOffer.productColorwayId}`
    : "";

  useEffect(() => {
    if (!offerMediaKey || activeOffer?.videoUrl || galleryImages.length === 0) return undefined;
    const frame = requestAnimationFrame(() => {
      setRandomMediaIndex((current) =>
        current !== null ? current : pickRandomGalleryIndex(galleryImages.length, -1, 0),
      );
    });
    return () => cancelAnimationFrame(frame);
  }, [activeOffer?.videoUrl, galleryImages.length, offerMediaKey]);

  const resolvedRandomMediaIndex =
    randomMediaIndex !== null
      ? randomMediaIndex % Math.max(1, galleryImages.length)
      : galleryImages.length > 1
        ? 1
        : 0;
  const randomMediaImageUrl = galleryImages[resolvedRandomMediaIndex]?.url ?? null;

  // Extra photos strictly come from the seller's uploaded ListingAdditionalImage records, capped at 4.
  const extraPhotoItems = useMemo(() => {
    const seen = new Set();
    const items = [];
    for (const img of (activeOffer?.additionalImages ?? []).slice(0, MAX_EXTRA_PHOTOS)) {
      if (isValidImageUrl(img.url) && !seen.has(img.url)) {
        seen.add(img.url);
        items.push({
          src: img.url,
          title: img.title || img.altText || `Extra photo ${items.length + 1}`,
          imageIndex: null,
        });
      }
    }
    return items.slice(0, MAX_EXTRA_PHOTOS);
  }, [activeOffer]);

  const productPhotoItems = useMemo(
    () =>
      galleryImages.map((img, index) => ({
        src: img.url,
        title: img.title || `${product.name} (${activeColorwayGroup?.name ?? ""}) · Image ${index + 1}`,
        imageIndex: index,
      })),
    [activeColorwayGroup?.name, galleryImages, product.name],
  );

  const lightboxItems = zoomMode === "extra" ? extraPhotoItems : productPhotoItems;
  const lightboxItem = lightboxItems[zoomIndex] ?? null;

  const pricing = useMemo(() => getSneakerPricing(activeOffer), [activeOffer]);
  const outOfStock = !activeOffer?.inStock;
  const lowStock = !outOfStock && activeOffer.totalQuantity > 0 && activeOffer.totalQuantity <= 5;
  const accent = getSneakerAccentColor(
    `${activeColorwayGroup?.color ?? ""} ${activeColorwayGroup?.name ?? ""}`,
    activeColorwayGroup?.colorHex,
  );

  const activeSeller = activeOffer?.seller ?? null;
  const sellerLocation = [activeSeller?.city, activeSeller?.province, activeSeller?.country]
    .filter(Boolean)
    .join(", ");

  const activeDescription = activeOffer?.description || product.description || null;
  const distinctCatalogDescription =
    product.description && activeOffer?.description && product.description !== activeOffer.description
      ? product.description
      : null;

  const hasSellerAdditionalInfo = Boolean(
    activeOffer?.conditionNotes ||
      activeOffer?.sizingNotes ||
      (activeOffer && activeOffer.boxIncluded !== null),
  );

  const syncUrlWithoutReload = useCallback(
    (nextListingId, nextColorwayId) => {
      if (typeof window === "undefined") return;
      const slug = slugifySneakerName(product.name);
      const nextPath = `/shop/${nextListingId}-${slug}?colorway=${encodeURIComponent(nextColorwayId)}`;
      const currentPath = `${window.location.pathname}${window.location.search}`;
      if (nextPath !== currentPath) {
        window.history.replaceState(null, "", nextPath);
      }
    },
    [product.name],
  );

  const handleSelectColorway = useCallback(
    (colorwayGroup) => {
      if (!activeColorwayGroup || colorwayGroup.productColorwayId === activeColorwayGroup.productColorwayId) {
        return;
      }
      const bestOffer = colorwayGroup.offers[0];
      if (!bestOffer) return;
      const nextImagesCount = (bestOffer.images ?? []).filter((img) => isValidImageUrl(img.url)).length;
      setSelectedColorwayId(colorwayGroup.productColorwayId);
      setSelectedListingId(bestOffer.listingId);
      setActiveImage(0);
      setRandomMediaIndex((current) =>
        pickRandomGalleryIndex(nextImagesCount, current ?? -1, 0),
      );
      setZoomOpen(false);
      setChatOpen(false);
      syncUrlWithoutReload(bestOffer.listingId, colorwayGroup.productColorwayId);
    },
    [activeColorwayGroup, syncUrlWithoutReload],
  );

  const handleSelectOffer = useCallback(
    (offer) => {
      if (!activeColorwayGroup || !activeOffer || offer.listingId === activeOffer.listingId) return;
      const nextImagesCount = (offer.images ?? []).filter((img) => isValidImageUrl(img.url)).length;
      setSelectedListingId(offer.listingId);
      setActiveImage(0);
      setRandomMediaIndex((current) =>
        pickRandomGalleryIndex(nextImagesCount, current ?? -1, 0),
      );
      setZoomOpen(false);
      setChatOpen(false);
      syncUrlWithoutReload(offer.listingId, activeColorwayGroup.productColorwayId);
    },
    [activeColorwayGroup, activeOffer, syncUrlWithoutReload],
  );

  const selectImage = useCallback(
    (next) => {
      if (!galleryImages.length) return;
      const nextIndex = (next + galleryImages.length) % galleryImages.length;
      setActiveImage(nextIndex);
      setRandomMediaIndex((current) =>
        pickRandomGalleryIndex(galleryImages.length, current ?? -1, nextIndex),
      );
    },
    [galleryImages.length],
  );

  const openLightbox = useCallback(
    (mode, index) => {
      const currentItems = mode === "extra" ? extraPhotoItems : productPhotoItems;
      if (!currentItems[index]) return;
      setZoomMode(mode);
      setZoomIndex(index);
      if (currentItems[index].imageIndex !== null && currentItems[index].imageIndex !== undefined) {
        setActiveImage(currentItems[index].imageIndex);
      }
      setZoomOpen(true);
    },
    [extraPhotoItems, productPhotoItems],
  );

  const moveLightbox = useCallback(
    (direction) => {
      const currentItems = zoomMode === "extra" ? extraPhotoItems : productPhotoItems;
      if (currentItems.length < 2) return;
      const next = (zoomIndex + direction + currentItems.length) % currentItems.length;
      setZoomIndex(next);
      if (currentItems[next].imageIndex !== null && currentItems[next].imageIndex !== undefined) {
        const nextGalleryIndex = currentItems[next].imageIndex;
        setActiveImage(nextGalleryIndex);
        setRandomMediaIndex((current) =>
          pickRandomGalleryIndex(galleryImages.length, current ?? -1, nextGalleryIndex),
        );
      }
    },
    [extraPhotoItems, galleryImages.length, productPhotoItems, zoomIndex, zoomMode],
  );

  const openSellerChat = useCallback(async () => {
    if (!activeOffer) return;
    setChatOpen(true);
    setChatLoading(true);
    try {
      const result = await getListingChatMessages(activeOffer.listingId);
      setChatAuthenticated(Boolean(result.authenticated));
      setChatMessages(result.messages ?? []);
    } catch (error) {
      ErrorAlert(error?.message || "Unable to load messages with this seller.");
    } finally {
      setChatLoading(false);
    }
  }, [activeOffer]);

  const handleSendChatMessage = async (event) => {
    event.preventDefault();
    if (!activeOffer || chatSending) return;
    const trimmed = chatDraft.trim();
    if (!trimmed) return;

    setChatSending(true);
    try {
      const formData = new FormData();
      formData.set("listingId", String(activeOffer.listingId));
      formData.set("message", trimmed);
      const created = await sendSellerMessage(formData);
      setChatMessages((prev) => [...prev, created]);
      setChatDraft("");
      SuccessAlert(`Message sent to ${activeSeller?.storeName ?? "seller"}.`);
    } catch (error) {
      ErrorAlert(error?.message || "Unable to send your message.");
    } finally {
      setChatSending(false);
    }
  };

  useEffect(() => {
    if (!chatOpen || !chatScrollRef.current) return;
    chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
  }, [chatMessages.length, chatOpen]);

  useEffect(() => {
    const mainImage = galleryMainImageRef.current;
    const thumbnail = thumbnailTrackRef.current?.querySelector("button");
    if (!mainImage || !thumbnail) return undefined;

    const updateSplit = () => {
      const thumbnailHeight = thumbnail.getBoundingClientRect().height;
      const trackStyles = window.getComputedStyle(thumbnailTrackRef.current);
      const gap = Number.parseFloat(trackStyles.rowGap) || 10;
      if (!thumbnailHeight) return;
      const fitCount = Math.max(
        1,
        Math.floor((mainImage.clientHeight + gap) / (thumbnailHeight + gap)),
      );
      setThumbnailSplitIndex((current) => (current === fitCount ? current : fitCount));
    };

    updateSplit();
    if (typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(updateSplit);
    observer.observe(mainImage);
    observer.observe(thumbnail);
    return () => observer.disconnect();
  }, [galleryImages.length]);

  useEffect(() => {
    if (!zoomOpen && !chatOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        setZoomOpen(false);
        setChatOpen(false);
      }
      if (zoomOpen && event.key === "ArrowLeft") moveLightbox(-1);
      if (zoomOpen && event.key === "ArrowRight") moveLightbox(1);
    };
    document.addEventListener("keydown", onKeyDown);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "";
    };
  }, [chatOpen, moveLightbox, zoomOpen]);

  const addCurrentProductToCart = async () => {
    if (!activeOffer || cartBusy || outOfStock) return;
    setCartBusy(true);
    try {
      const selectedInventory = inventoryOptions.find(
        (option) => option.size === resolvedSelectedSize && option.quantity > 0,
      );
      if (!selectedInventory) {
        throw new Error("Choose an available UK size before adding this listing to your cart.");
      }
      const formData = new FormData();
      formData.set("inventoryId", String(selectedInventory.inventoryId));
      await addToCart(formData);
      window.dispatchEvent(new Event("kickflow:cart-updated"));
      SuccessAlert(`${product.name} (${activeColorwayGroup.name}) added to your cart.`);
    } catch (error) {
      ErrorAlert(error?.message || "Unable to add this item to your cart.");
    } finally {
      setCartBusy(false);
    }
  };

  if (!activeColorwayGroup || !activeOffer || !activeSeller) {
    return (
      <div className="mx-auto w-full max-w-4xl px-6 pt-28 pb-24 text-center text-(--color-text-muted)">
        <p className="text-base font-medium text-(--color-text-primary)">
          This product listing is currently unavailable.
        </p>
        <Link href="/shop" className="mt-4 inline-flex items-center gap-1.5 text-sm text-(--color-brand) hover:underline">
          <ArrowLeft className="size-4" /> Back to Shop
        </Link>
      </div>
    );
  }

  return (
    <div
      className="mx-auto w-full max-w-7xl px-6 pt-24 pb-24 text-(--color-text-primary) sm:px-10 sm:pt-28 lg:px-14 lg:pb-12"
      style={{ "--product-accent": accent }}
    >
      <div className="mb-5 flex items-center gap-2 text-sm text-(--color-text-muted)">
        <Link href="/shop" className="inline-flex items-center gap-1.5 transition hover:text-(--color-text-primary)">
          <ArrowLeft className="size-4" aria-hidden="true" /> Shop
        </Link>
        <span aria-hidden="true">/</span>
        <span className="max-w-[60vw] truncate text-(--color-text-secondary)">{product.name}</span>
      </div>

      {/* Align both columns at start so the gallery grid never stretches vertically and pushes overflow thumbnails down. */}
      <section className="grid min-w-0 items-start gap-6 lg:grid-cols-2 lg:gap-10" aria-label="Product overview">
        <div className="grid min-w-0 content-start items-start gap-2.5 lg:grid-cols-[72px_minmax(0,1fr)]">
          <div
            ref={galleryMainImageRef}
            className="group relative order-1 aspect-square min-w-0 overflow-hidden rounded-3xl bg-[#f4f4f6] lg:col-start-2 lg:row-start-1"
          >
            {activeImageUrl ? (
              <div
                className="absolute inset-0 flex touch-pan-y select-none items-center justify-center"
                onPointerDown={(event) => {
                  pointerStartX.current = event.pointerType === "mouse" ? event.clientX : null;
                }}
                onPointerUp={(event) => {
                  if (pointerStartX.current === null) return;
                  const delta = event.clientX - pointerStartX.current;
                  pointerStartX.current = null;
                  if (Math.abs(delta) > 40) {
                    suppressZoom.current = true;
                    event.preventDefault();
                    selectImage(safeActiveImage + (delta < 0 ? 1 : -1));
                    window.setTimeout(() => {
                      suppressZoom.current = false;
                    }, 300);
                  }
                }}
                onTouchStart={(event) => {
                  if (event.touches.length !== 1) return;
                  touchStartX.current = event.touches[0].clientX;
                  touchStartY.current = event.touches[0].clientY;
                }}
                onTouchEnd={(event) => {
                  if (touchStartX.current === null || touchStartY.current === null) return;
                  const touch = event.changedTouches[0];
                  const deltaX = touch.clientX - touchStartX.current;
                  const deltaY = touch.clientY - touchStartY.current;
                  touchStartX.current = null;
                  touchStartY.current = null;
                  if (Math.abs(deltaX) >= 35 && Math.abs(deltaX) > Math.abs(deltaY)) {
                    suppressZoom.current = true;
                    selectImage(safeActiveImage + (deltaX < 0 ? 1 : -1));
                    window.setTimeout(() => {
                      suppressZoom.current = false;
                    }, 300);
                  }
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    if (suppressZoom.current) {
                      suppressZoom.current = false;
                      return;
                    }
                    openLightbox("product", safeActiveImage);
                  }}
                  aria-label="Zoom product image"
                  className="absolute inset-0 z-[1] cursor-zoom-in"
                >
                  <Image
                    key={`${activeOffer.listingId}-${activeColorwayGroup.productColorwayId}-${activeImageUrl}`}
                    src={activeImageUrl}
                    alt={activeImageItem?.altText || `${product.name} — ${activeColorwayGroup.name}`}
                    fill
                    priority
                    sizes="(max-width: 1024px) 100vw, 50vw"
                    unoptimized={shouldUnoptimizeImage(activeImageUrl)}
                    className="object-cover transition-transform duration-300 hover:scale-[1.025]"
                  />
                </button>
                {galleryImages.length > 1 && (
                  <>
                    <button
                      type="button"
                      aria-label="Previous product image"
                      onClick={() => selectImage(safeActiveImage - 1)}
                      className="pointer-events-none absolute left-3 top-1/2 z-10 grid size-10 -translate-y-1/2 place-items-center rounded-full border border-white/10 bg-black/55 text-white opacity-0 backdrop-blur transition-opacity duration-200 group-hover:pointer-events-auto group-hover:opacity-100 focus-visible:pointer-events-auto focus-visible:opacity-100"
                    >
                      <ChevronLeft className="size-5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Next product image"
                      onClick={() => selectImage(safeActiveImage + 1)}
                      className="pointer-events-none absolute right-3 top-1/2 z-10 grid size-10 -translate-y-1/2 place-items-center rounded-full border border-white/10 bg-black/55 text-white opacity-0 backdrop-blur transition-opacity duration-200 group-hover:pointer-events-auto group-hover:opacity-100 focus-visible:pointer-events-auto focus-visible:opacity-100"
                    >
                      <ChevronRight className="size-5" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  aria-label="Inspect image at full size"
                  onClick={() => openLightbox("product", safeActiveImage)}
                  className="pointer-events-none absolute bottom-4 right-4 z-10 grid size-10 place-items-center rounded-full border border-white/10 bg-black/60 text-white opacity-0 backdrop-blur transition-opacity duration-200 group-hover:pointer-events-auto group-hover:opacity-100 focus-visible:pointer-events-auto focus-visible:opacity-100"
                >
                  <ZoomIn className="size-5" />
                </button>
                {galleryImages.length > 1 && (
                  <div className="pointer-events-none absolute bottom-5 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 opacity-0 transition-opacity duration-200 group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100">
                    {galleryImages.map((img, index) => (
                      <button
                        key={`${img.url}-${index}`}
                        type="button"
                        aria-label={`Show image ${index + 1}`}
                        aria-current={safeActiveImage === index ? "true" : undefined}
                        onClick={() => selectImage(index)}
                        className={cn(
                          "h-1.5 rounded-full transition-all duration-200",
                          safeActiveImage === index
                            ? "w-5 bg-(--product-accent)"
                            : "w-1.5 bg-white/55 hover:bg-white/85",
                        )}
                      />
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="grid h-full place-items-center bg-(--color-surface-secondary) p-8 text-center text-sm text-(--color-text-muted)">
                <div>
                  <Box className="mx-auto mb-2 size-8" />
                  <p>No product photos available for this colorway.</p>
                </div>
              </div>
            )}
          </div>

          {galleryImages.length > 1 && (
            <div
              ref={thumbnailTrackRef}
              className="order-2 flex flex-wrap gap-2.5 overflow-visible lg:col-start-1 lg:row-start-1 lg:flex-nowrap lg:flex-col"
            >
              {galleryImages.slice(0, thumbnailSplitIndex).map((img, index) => (
                <button
                  key={`${img.url}-${index}`}
                  type="button"
                  onClick={() => selectImage(index)}
                  aria-label={`Show product image ${index + 1}`}
                  aria-current={safeActiveImage === index ? "true" : undefined}
                  className={cn(
                    "relative size-16 shrink-0 overflow-hidden rounded-xl border transition sm:size-[72px]",
                    safeActiveImage === index
                      ? "border-(--color-brand)/70 ring-1 ring-(--color-brand)/25"
                      : "border-(--color-border)/60 hover:border-(--color-border-strong)",
                  )}
                >
                  <Image
                    src={img.url}
                    alt={img.altText || `${product.name} thumbnail ${index + 1}`}
                    fill
                    sizes="72px"
                    unoptimized={shouldUnoptimizeImage(img.url)}
                    className="object-cover"
                  />
                </button>
              ))}
            </div>
          )}

          {galleryImages.length > thumbnailSplitIndex && (
            <div className="order-3 flex flex-wrap gap-2.5 overflow-visible lg:col-start-2 lg:row-start-2">
              {galleryImages.slice(thumbnailSplitIndex).map((img, offset) => {
                const index = offset + thumbnailSplitIndex;
                return (
                  <button
                    key={`${img.url}-${index}`}
                    type="button"
                    onClick={() => selectImage(index)}
                    aria-label={`Show product image ${index + 1}`}
                    aria-current={safeActiveImage === index ? "true" : undefined}
                    className={cn(
                      "relative size-16 shrink-0 overflow-hidden rounded-xl border transition sm:size-[72px]",
                      safeActiveImage === index
                        ? "border-(--color-brand)/70 ring-1 ring-(--color-brand)/25"
                        : "border-(--color-border)/60 hover:border-(--color-border-strong)",
                    )}
                  >
                    <Image
                      src={img.url}
                      alt={img.altText || `${product.name} thumbnail ${index + 1}`}
                      fill
                      sizes="72px"
                      unoptimized={shouldUnoptimizeImage(img.url)}
                      className="object-cover"
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex min-w-0 flex-col py-1 lg:py-3">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            {(activeOffer.isNewArrival || product.category) && (
              <span className="rounded-full border border-(--color-brand)/30 bg-(--color-brand)/10 px-3 py-1 text-xs font-semibold text-(--color-brand)">
                {activeOffer.isNewArrival ? "New Arrival" : product.category}
              </span>
            )}
            {lowStock ? (
              <span className="rounded-full border border-(--color-warning)/30 bg-(--color-warning)/10 px-3 py-1 text-xs font-medium text-(--color-warning)">
                Only {activeOffer.totalQuantity} left
              </span>
            ) : (
              <span className="rounded-full border border-(--color-border) bg-(--color-surface-secondary) px-3 py-1 text-xs text-(--color-text-secondary)">
                {outOfStock ? "Sold out" : `In stock (${activeOffer.totalQuantity})`}
              </span>
            )}
            {product.modelNumber && (
              <span className="rounded-full border border-(--color-border) bg-(--color-surface-secondary) px-3 py-1 text-xs text-(--color-text-muted)">
                SKU {product.modelNumber}
              </span>
            )}
          </div>

          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-(--color-text-muted)">
            {product.brand}
          </p>
          <h1 className="text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
            {product.name}
          </h1>

          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
            {product.reviewSummary.count > 0 ? (
              <>
                <ProductStars
                  rating={product.reviewSummary.averageRating}
                  count={product.reviewSummary.count}
                />
                <button
                  type="button"
                  onClick={() => setActiveTab("Reviews")}
                  className="text-sm text-(--color-text-muted) underline-offset-4 hover:text-(--color-text-primary) hover:underline"
                >
                  {product.reviewSummary.count}{" "}
                  {product.reviewSummary.count === 1 ? "verified buyer review" : "verified buyer reviews"}
                </button>
              </>
            ) : (
              <span className="text-sm text-(--color-text-muted)">No reviews yet</span>
            )}
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2">
            <span
              className={cn(
                "text-2xl font-semibold tabular-nums",
                pricing.isOnSale ? "text-(--color-brand)" : "text-(--color-text-primary)",
              )}
            >
              {formatZarPrice(pricing.discountedPrice)}
            </span>
            {pricing.isOnSale && (
              <>
                <span className="text-base text-(--color-text-muted) line-through tabular-nums">
                  {formatZarPrice(pricing.originalPrice)}
                </span>
                <span className="rounded-full bg-(--color-success)/12 px-2.5 py-1 text-xs font-semibold text-(--color-success)">
                  -{pricing.discountPercent}%
                </span>
              </>
            )}
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-(--color-text-muted)">
            <Store className="size-3.5 text-(--color-brand)" aria-hidden="true" />
            <span>Sold by</span>
            <button
              type="button"
              onClick={() => setActiveTab("Seller Details")}
              className="inline-flex items-center gap-1 font-medium text-(--color-text-primary) underline-offset-4 hover:underline"
            >
              {activeSeller.storeName}
              {activeSeller.verificationStatus === "VERIFIED" && (
                <BadgeCheck className="size-3.5 text-(--color-brand)" aria-label="Verified seller" />
              )}
            </button>
            {sellerLocation && <span>· {sellerLocation}</span>}
          </div>

          {activeDescription && (
            <p className="mt-4 max-w-2xl text-sm leading-7 text-(--color-text-secondary)">
              {activeDescription}
            </p>
          )}

          {colorwayGroups.length > 0 && (
            <div className="mt-5">
              <div className="mb-2 flex items-center justify-between gap-3 text-sm">
                <span className="font-medium">
                  Colorway{" "}
                  <span className="text-xs font-normal text-(--color-text-muted)">
                    ({colorwayGroups.length} {colorwayGroups.length === 1 ? "option" : "options"})
                  </span>
                </span>
                <span className="truncate text-(--color-text-muted)">
                  {activeColorwayGroup.name}
                  {activeColorwayGroup.color &&
                  activeColorwayGroup.color.toLowerCase() !== activeColorwayGroup.name.toLowerCase()
                    ? ` · ${activeColorwayGroup.color}`
                    : ""}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {colorwayGroups.map((group) => {
                  const isSelected = group.productColorwayId === activeColorwayGroup.productColorwayId;
                  const swatchBg = getSwatchBackground(group);
                  const lightSwatch = isLightHex(group.colorHex || swatchBg);
                  return (
                    <button
                      key={group.productColorwayId}
                      type="button"
                      onClick={() => handleSelectColorway(group)}
                      title={`${group.name}${group.inStock ? "" : " (Sold out)"}`}
                      aria-label={`Select ${group.name} colorway${group.inStock ? "" : " (Sold out)"}`}
                      aria-pressed={isSelected}
                      className={cn(
                        "relative grid size-9 cursor-pointer place-items-center rounded-full border transition",
                        isSelected
                          ? "border-(--color-brand) ring-2 ring-(--color-brand)/40 ring-offset-2 ring-offset-(--color-background)"
                          : "border-(--color-border) hover:scale-105",
                        !group.inStock && "opacity-45",
                      )}
                      style={{ background: swatchBg }}
                    >
                      {isSelected && (
                        <Check
                          className={cn(
                            "size-4 drop-shadow",
                            lightSwatch ? "text-neutral-900" : "text-white",
                          )}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {activeColorwayGroup.offers.length > 0 && (
            <div className="mt-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)">
                Available from {activeColorwayGroup.offers.length}{" "}
                {activeColorwayGroup.offers.length === 1 ? "seller" : "sellers"} for{" "}
                {activeColorwayGroup.name}
              </p>
              <div className="flex flex-wrap gap-2">
                {activeColorwayGroup.offers.map((offer) => {
                  const isSelectedOffer = offer.listingId === activeOffer.listingId;
                  const offerPricing = getSneakerPricing(offer);
                  return (
                    <button
                      key={offer.listingId}
                      type="button"
                      onClick={() => handleSelectOffer(offer)}
                      aria-pressed={isSelectedOffer}
                      className={cn(
                        "flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs transition",
                        isSelectedOffer
                          ? "border-(--color-brand) bg-(--color-brand)/12 text-(--color-text-primary) ring-1 ring-(--color-brand)/40"
                          : "border-(--color-border) bg-(--color-surface-secondary) text-(--color-text-secondary) hover:border-(--color-brand)/50",
                        !offer.inStock && "opacity-55",
                      )}
                    >
                      <span className="inline-flex items-center gap-1 font-medium">
                        {offer.seller.storeName}
                        {offer.seller.verificationStatus === "VERIFIED" && (
                          <BadgeCheck className="size-3.5 text-(--color-brand)" aria-hidden="true" />
                        )}
                      </span>
                      <span className="font-semibold tabular-nums text-(--color-text-primary)">
                        {formatZarPrice(offerPricing.discountedPrice)}
                      </span>
                      {!offer.inStock && (
                        <span className="text-[10px] text-(--color-text-muted)">Sold out</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {inventoryOptions.length > 0 && (
            <div className="mt-5">
              <div className="mb-2 flex items-center justify-between gap-2 text-sm">
                <span className="font-medium">Size</span>
                {activeOffer.sizingNotes && (
                  <span className="truncate text-xs text-(--color-text-muted)">
                    {activeOffer.sizingNotes}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {inventoryOptions.map((inv) => {
                  const isAvailable = inv.quantity > 0;
                  const isSelected = resolvedSelectedSize === inv.size;
                  return (
                    <button
                      key={inv.inventoryId}
                      type="button"
                      disabled={!isAvailable}
                      onClick={() => setSelectedSize(inv.size)}
                      aria-pressed={isSelected}
                      aria-label={`UK ${inv.size}${isAvailable ? `, ${inv.quantity} available` : ", out of stock"}`}
                      className={cn(
                        "min-w-12 rounded-xl border px-3 py-2 text-sm font-medium transition",
                        isSelected
                          ? "border-(--color-brand) bg-(--color-brand)/12 text-(--color-brand) ring-1 ring-(--color-brand)/50"
                          : "border-(--color-border) bg-(--color-surface-secondary) hover:border-(--color-brand)/50",
                        !isAvailable &&
                          "cursor-not-allowed opacity-40 line-through hover:border-(--color-border)",
                      )}
                    >
                      UK {inv.size}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Button
              type="button"
              disabled={outOfStock || cartBusy || inventoryOptions.every((inv) => inv.quantity <= 0)}
              onClick={addCurrentProductToCart}
              className="h-12 min-w-0 flex-1 rounded-xl bg-(--color-brand) px-5 font-semibold text-white shadow-[0_8px_26px_-12px_var(--color-brand)] hover:bg-(--color-brand-hover) disabled:cursor-not-allowed disabled:opacity-50"
            >
              {cartBusy ? (
                "Adding…"
              ) : outOfStock ? (
                "Out of Stock"
              ) : (
                <>
                  <ShoppingBag className="mr-2 size-4" />
                  Add to Cart
                </>
              )}
            </Button>
            <div
              className="grid size-12 shrink-0 place-items-center rounded-xl border border-(--color-border) bg-(--color-surface-secondary) transition-colors hover:border-(--color-brand)/50 hover:bg-(--color-brand)/5"
              aria-label="Wishlist"
            >
              <BookmarkSneaker
                iconOnly
                sneakerID={product.id}
                sneakerWishlist={Boolean(product.wishlist)}
                className="size-5 text-(--color-text-primary)"
                containerClassName="flex size-full cursor-pointer items-center justify-center"
              />
            </div>
          </div>

          <div className="mt-5 grid grid-cols-3 gap-2 border-t border-(--color-border) pt-4 text-center text-[10px] leading-tight text-(--color-text-muted) sm:text-xs">
            <div className="flex flex-col items-center gap-1.5">
              <ShieldCheck className="size-4 text-(--color-brand)" />
              <span>
                {activeSeller.verificationStatus === "VERIFIED"
                  ? "Verified Seller"
                  : "Marketplace Protected"}
              </span>
            </div>
            <div className="flex flex-col items-center gap-1.5">
              <Truck className="size-4 text-(--color-brand)" />
              <span>{activeSeller.city ? `Ships from ${activeSeller.city}` : "Tracked Delivery"}</span>
            </div>
            <div className="flex flex-col items-center gap-1.5">
              <LockKeyhole className="size-4 text-(--color-brand)" />
              <span>Secure Checkout</span>
            </div>
          </div>
        </div>
      </section>

      <section
        className="mt-10 grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(300px,0.8fr)]"
        aria-label="Product information"
      >
        <div className="flex h-[420px] min-w-0 flex-col overflow-hidden rounded-2xl border border-(--color-border) bg-(--color-surface-secondary)">
          <div
            role="tablist"
            aria-label="Product information tabs"
            className="flex shrink-0 flex-wrap justify-center gap-1 border-b border-(--color-border) px-3 pt-2 sm:px-5"
          >
            {TABS.map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={activeTab === tab}
                onClick={() => setActiveTab(tab)}
                className={cn(
                  "relative shrink-0 px-3 py-3 text-xs font-medium transition sm:px-4 sm:text-sm",
                  activeTab === tab
                    ? "text-(--color-brand) after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:rounded-full after:bg-(--color-brand)"
                    : "text-(--color-text-muted) hover:text-(--color-text-primary)",
                )}
              >
                {tab === "Reviews" && product.reviewSummary.count > 0
                  ? `Reviews (${product.reviewSummary.count})`
                  : tab}
              </button>
            ))}
          </div>

          <div role="tabpanel" className="min-h-0 flex-1 overflow-y-auto p-5 custom-scrollbar sm:p-7">
            {activeTab === "Description" && (
              <div className="space-y-5">
                {activeDescription && (
                  <p className="max-w-3xl whitespace-pre-line text-sm leading-7 text-(--color-text-secondary)">
                    {activeDescription}
                  </p>
                )}

                {distinctCatalogDescription && (
                  <p className="max-w-3xl whitespace-pre-line text-sm leading-7 text-(--color-text-muted)">
                    {distinctCatalogDescription}
                  </p>
                )}

                {/* Permanently visible Additional Information container */}
                <div className="rounded-xl border border-(--color-border) bg-(--color-background)/35 p-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)">
                    Additional Information
                  </h3>
                  {hasSellerAdditionalInfo ? (
                    <dl className="mt-3 space-y-2.5 text-sm">
                      {activeOffer.conditionNotes && (
                        <div>
                          <dt className="text-xs font-medium text-(--color-text-muted)">Condition</dt>
                          <dd className="mt-0.5 leading-6 text-(--color-text-secondary)">
                            {activeOffer.conditionNotes}
                          </dd>
                        </div>
                      )}
                      {activeOffer.sizingNotes && (
                        <div>
                          <dt className="text-xs font-medium text-(--color-text-muted)">Sizing</dt>
                          <dd className="mt-0.5 leading-6 text-(--color-text-secondary)">
                            {activeOffer.sizingNotes}
                          </dd>
                        </div>
                      )}
                      {activeOffer.boxIncluded !== null && (
                        <div>
                          <dt className="text-xs font-medium text-(--color-text-muted)">Packaging</dt>
                          <dd className="mt-0.5 leading-6 text-(--color-text-secondary)">
                            {activeOffer.boxIncluded
                              ? "Original box included"
                              : "Original box not included"}
                          </dd>
                        </div>
                      )}
                      {product.modelNumber && (
                        <div>
                          <dt className="text-xs font-medium text-(--color-text-muted)">Model Number</dt>
                          <dd className="mt-0.5 font-mono text-xs text-(--color-text-secondary)">
                            {product.modelNumber}
                          </dd>
                        </div>
                      )}
                    </dl>
                  ) : (
                    <p className="mt-2 text-sm text-(--color-text-muted)">
                      Seller did not provide additional information
                    </p>
                  )}
                </div>

                {/* Permanently visible Extra Photos container (max 4 photos) */}
                <div>
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold">Extra Photos</h3>
                    <span className="text-xs text-(--color-text-muted)">
                      {extraPhotoItems.length} / {MAX_EXTRA_PHOTOS}
                    </span>
                  </div>
                  {extraPhotoItems.length > 0 ? (
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      {extraPhotoItems.slice(0, MAX_EXTRA_PHOTOS).map((item, index) => (
                        <div key={`${item.src}-${index}`} className="min-w-0">
                          <button
                            type="button"
                            onClick={() => openLightbox("extra", index)}
                            aria-label={`Open ${item.title} photo`}
                            className="group relative block aspect-square w-full cursor-pointer overflow-hidden rounded-xl border border-(--color-border) bg-(--color-background)/55 focus-visible:outline focus-visible:outline-2 focus-visible:outline-(--color-brand)"
                          >
                            <Image
                              src={item.src}
                              alt={item.title}
                              fill
                              sizes="(max-width: 640px) 45vw, 20vw"
                              unoptimized={shouldUnoptimizeImage(item.src)}
                              className="object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                            />
                          </button>
                          <p className="mt-2 truncate text-xs font-medium leading-4 text-(--color-text-secondary)">
                            {item.title}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-(--color-border) bg-(--color-background)/35 px-4 py-8 text-center text-(--color-text-muted)">
                      <ImageOff className="mb-2 size-6 opacity-70" aria-hidden="true" />
                      <p className="text-xs font-medium text-(--color-text-secondary)">No image available</p>
                      <p className="mt-0.5 text-[11px] text-(--color-text-muted)">
                        The seller has not uploaded extra photos for this listing.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === "Reviews" && (
              <div className="space-y-5">
                <p className="text-sm leading-6 text-(--color-text-muted)">
                  Read verified buyer feedback on fit, condition, and delivery before making your purchase.
                </p>

                {product.reviewSummary.count > 0 ? (
                  <>
                    <div className="flex flex-wrap items-center gap-4 rounded-xl border border-(--color-border) bg-(--color-background)/45 p-4">
                      <span className="text-4xl font-bold tabular-nums">
                        {product.reviewSummary.averageRating.toFixed(1)}
                      </span>
                      <div>
                        <ProductStars
                          rating={product.reviewSummary.averageRating}
                          count={product.reviewSummary.count}
                        />
                        <p className="mt-1 text-xs text-(--color-text-muted)">
                          Based on {product.reviewSummary.count}{" "}
                          {product.reviewSummary.count === 1 ? "verified purchase" : "verified purchases"}
                        </p>
                      </div>
                    </div>
                    <div className="space-y-3">
                      {product.reviews.map((review) => (
                        <BuyerReviewCard key={review.id} review={review} />
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="flex flex-col items-center justify-center rounded-xl border border-(--color-border) bg-(--color-background)/35 px-6 py-10 text-center">
                    <Star className="mb-2 size-6 text-(--color-text-muted)" aria-hidden="true" />
                    <p className="text-sm font-medium text-(--color-text-primary)">No reviews yet</p>
                    <p className="mt-1 max-w-sm text-xs text-(--color-text-muted)">
                      Verified buyers who complete an order for this sneaker can share their rating and review here.
                    </p>
                  </div>
                )}
              </div>
            )}

            {activeTab === "Seller Details" && (
              <div className="rounded-2xl border border-(--color-border) bg-(--color-background)/45 p-5 sm:p-6">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    {activeSeller.logo ? (
                      <div className="relative size-12 shrink-0 overflow-hidden rounded-full border border-(--color-border)">
                        <Image
                          src={activeSeller.logo}
                          alt={`${activeSeller.storeName} logo`}
                          fill
                          sizes="48px"
                          unoptimized
                          className="object-cover"
                        />
                      </div>
                    ) : (
                      <div className="grid size-12 shrink-0 place-items-center rounded-full bg-(--color-brand)/15 text-sm font-semibold text-(--color-brand)">
                        {getInitials(activeSeller.storeName)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-1.5 font-semibold text-(--color-text-primary)">
                        {activeSeller.storeName}
                        {activeSeller.verificationStatus === "VERIFIED" && (
                          <BadgeCheck aria-label="Verified seller" className="size-4 text-(--color-brand)" />
                        )}
                      </p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-(--color-text-muted)">
                        {sellerLocation && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="size-3" aria-hidden="true" />
                            {sellerLocation}
                          </span>
                        )}
                        {activeSeller.businessType && <span>· {activeSeller.businessType}</span>}
                      </p>
                    </div>
                  </div>
                  {activeSeller.verificationStatus === "VERIFIED" ? (
                    <span className="shrink-0 rounded-full border border-(--color-brand)/30 bg-(--color-brand)/10 px-2.5 py-1 text-[11px] font-medium text-(--color-brand)">
                      Verified
                    </span>
                  ) : activeSeller.verificationStatus === "PENDING" ? (
                    <span className="shrink-0 rounded-full border border-(--color-border) px-2.5 py-1 text-[11px] text-(--color-text-muted)">
                      Verification Pending
                    </span>
                  ) : null}
                </div>

                {activeSeller.businessDescription && (
                  <p className="mt-4 text-sm leading-6 text-(--color-text-secondary)">
                    {activeSeller.businessDescription}
                  </p>
                )}

                <div className="mt-5 grid grid-cols-2 gap-3 text-sm">
                  <div className="rounded-xl border border-(--color-border) p-3">
                    <p className="text-xs text-(--color-text-muted)">Seller rating</p>
                    <p className="mt-1 flex items-center gap-1.5 font-medium">
                      {activeSeller.reviewSummary.count > 0 ? (
                        <>
                          <Star aria-hidden="true" className="size-3.5 fill-current text-(--color-brand)" />
                          {activeSeller.reviewSummary.averageRating.toFixed(1)}
                          <span className="text-xs font-normal text-(--color-text-muted)">
                            ({activeSeller.reviewSummary.count})
                          </span>
                        </>
                      ) : (
                        <span className="text-xs font-normal text-(--color-text-muted)">No ratings yet</span>
                      )}
                    </p>
                  </div>
                  <div className="rounded-xl border border-(--color-border) p-3">
                    <p className="text-xs text-(--color-text-muted)">Completed sales</p>
                    <p className="mt-1 font-medium tabular-nums">
                      {activeSeller.completedSalesCount}{" "}
                      {activeSeller.completedSalesCount === 1 ? "order" : "orders"}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={openSellerChat}
                  className="mt-5 inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-(--color-brand) px-4 text-sm font-semibold text-white transition hover:bg-(--color-brand-hover) focus-visible:outline focus-visible:outline-2 focus-visible:outline-(--color-brand)"
                >
                  <MessageCircle className="size-4" aria-hidden="true" />
                  Chat with Seller
                </button>

                {activeSeller.website && (
                  <a
                    href={activeSeller.website}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-(--color-brand-hover) hover:underline"
                  >
                    Visit store website
                    <ExternalLink className="size-3.5" aria-hidden="true" />
                  </a>
                )}

                <div className="mt-6 border-t border-(--color-border) pt-5">
                  <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
                    <div>
                      <h3 className="font-semibold">Seller Reviews</h3>
                      <p className="mt-0.5 text-xs text-(--color-text-muted)">
                        Verified feedback for {activeSeller.storeName}
                      </p>
                    </div>
                    {activeSeller.reviewSummary.count > 0 && (
                      <span className="text-sm font-semibold text-(--color-brand)">
                        {activeSeller.reviewSummary.averageRating.toFixed(1)} / 5
                      </span>
                    )}
                  </div>
                  {activeSeller.reviews.length > 0 ? (
                    <div className="space-y-3">
                      {activeSeller.reviews.map((review) => (
                        <BuyerReviewCard key={review.id} review={review} />
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-(--color-text-muted)">
                      No seller reviews recorded for {activeSeller.storeName} yet.
                    </p>
                  )}
                </div>
              </div>
            )}

            {activeTab === "Authenticity & Delivery" && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-(--color-border) bg-(--color-background)/45 p-4">
                  <ShieldCheck className="mb-3 size-5 text-(--color-brand)" />
                  <h3 className="font-semibold">Seller Verification &amp; Policy</h3>
                  <p className="mt-1 text-xs font-medium text-(--color-brand)">
                    {activeSeller.storeName} ·{" "}
                    {activeSeller.verificationStatus === "VERIFIED"
                      ? "Verified Seller"
                      : activeSeller.verificationStatus === "PENDING"
                        ? "Verification Pending"
                        : "Unverified Seller"}
                  </p>
                  {activeSeller.sellingPolicy && (
                    <p className="mt-2 text-sm leading-6 text-(--color-text-secondary)">
                      {activeSeller.sellingPolicy}
                    </p>
                  )}
                </div>

                <div className="rounded-xl border border-(--color-border) bg-(--color-background)/45 p-4">
                  <Truck className="mb-3 size-5 text-(--color-brand)" />
                  <h3 className="font-semibold">Dispatch &amp; Packaging</h3>
                  <dl className="mt-2 space-y-2 text-sm text-(--color-text-secondary)">
                    {sellerLocation && (
                      <div>
                        <dt className="text-xs text-(--color-text-muted)">Ships from</dt>
                        <dd>{sellerLocation}</dd>
                      </div>
                    )}
                    {activeSeller.locationType && (
                      <div>
                        <dt className="text-xs text-(--color-text-muted)">Fulfillment location</dt>
                        <dd>{activeSeller.locationType}</dd>
                      </div>
                    )}
                    {activeOffer.boxIncluded !== null && (
                      <div>
                        <dt className="text-xs text-(--color-text-muted)">Packaging</dt>
                        <dd>
                          {activeOffer.boxIncluded
                            ? "Original box included"
                            : "Original box not included"}
                        </dd>
                      </div>
                    )}
                  </dl>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right-side media preview card: seller video if uploaded, otherwise a random photo from the active shoe's gallery */}
        <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-[#f4f4f6] lg:aspect-auto lg:h-[420px]">
          {activeOffer.videoUrl ? (
            <video
              key={activeOffer.videoUrl}
              src={activeOffer.videoUrl}
              autoPlay
              muted
              loop
              playsInline
              controls
              className="absolute inset-0 size-full object-cover"
              aria-label={`${product.name} seller video`}
            />
          ) : randomMediaImageUrl ? (
            <Image
              key={`${offerMediaKey}-${randomMediaImageUrl}`}
              src={randomMediaImageUrl}
              alt={`${product.name} (${activeColorwayGroup.name}) showcase view`}
              fill
              sizes="(max-width: 1024px) 100vw, 40vw"
              unoptimized={shouldUnoptimizeImage(randomMediaImageUrl)}
              className="object-cover"
            />
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-(--color-surface-secondary) p-6 text-center text-(--color-text-muted)">
              <Package className="mb-2 size-7 opacity-70" aria-hidden="true" />
              <p className="text-sm font-medium text-(--color-text-secondary)">No media available</p>
            </div>
          )}
        </div>
      </section>

      {relatedProducts.length > 0 && (
        <section className="mt-12" aria-labelledby="more-like-this-title">
          <div className="mb-5 flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-(--color-brand)">
                Picked for you
              </p>
              <h2 id="more-like-this-title" className="mt-1 text-2xl font-bold tracking-tight">
                More Like This
              </h2>
            </div>
            <span className="text-xs text-(--color-text-muted)">Similar styles and brands</span>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
            {relatedProducts.slice(0, 4).map((related) => (
              <SneakerCard
                key={related.productId ?? related.id}
                sneaker={related}
                showAddToCart={false}
              />
            ))}
          </div>
        </section>
      )}

      {/* Interactive Buyer-to-Seller Chat Dialog */}
      {chatOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Chat with ${activeSeller.storeName}`}
          className="fixed inset-0 z-[100] flex items-end justify-center bg-black/75 p-4 backdrop-blur-sm sm:items-center"
          onClick={() => setChatOpen(false)}
        >
          <div
            onClick={(event) => event.stopPropagation()}
            className="flex h-[min(560px,85dvh)] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-(--color-border) bg-[#131318] text-(--color-text-primary) shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3 border-b border-(--color-border) px-5 py-4">
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 truncate text-sm font-semibold">
                  {activeSeller.storeName}
                  {activeSeller.verificationStatus === "VERIFIED" && (
                    <BadgeCheck className="size-4 shrink-0 text-(--color-brand)" aria-hidden="true" />
                  )}
                </p>
                <p className="truncate text-xs text-(--color-text-muted)">
                  {product.name} · {activeColorwayGroup.name} · {formatZarPrice(pricing.discountedPrice)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setChatOpen(false)}
                aria-label="Close chat"
                className="grid size-9 shrink-0 place-items-center rounded-full border border-(--color-border) text-(--color-text-muted) transition hover:bg-(--color-surface-hover) hover:text-(--color-text-primary)"
              >
                <X className="size-4" />
              </button>
            </div>

            <div
              ref={chatScrollRef}
              className="custom-scrollbar flex-1 space-y-3 overflow-y-auto px-5 py-4"
            >
              {chatLoading ? (
                <div className="flex h-full items-center justify-center gap-2 text-sm text-(--color-text-muted)">
                  <Loader2 className="size-4 animate-spin" />
                  Loading conversation...
                </div>
              ) : !chatAuthenticated ? (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <MessageCircle className="mb-3 size-8 text-(--color-brand)" aria-hidden="true" />
                  <p className="text-sm font-semibold text-(--color-text-primary)">
                    Sign in to chat with {activeSeller.storeName}
                  </p>
                  <p className="mt-1 max-w-xs text-xs text-(--color-text-muted)">
                    Ask about sizing, condition, or shipping directly on this listing once signed in.
                  </p>
                  <Link
                    href="/sign-in"
                    className="mt-5 inline-flex h-10 items-center justify-center rounded-full bg-(--color-brand) px-6 text-sm font-semibold text-white transition hover:bg-(--color-brand-hover)"
                  >
                    Sign In
                  </Link>
                </div>
              ) : chatMessages.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center text-(--color-text-muted)">
                  <MessageCircle className="mb-2 size-7 opacity-60" aria-hidden="true" />
                  <p className="text-sm font-medium text-(--color-text-secondary)">
                    Start a conversation with {activeSeller.storeName}
                  </p>
                  <p className="mt-1 max-w-xs text-xs">
                    Ask about fit, packaging, or delivery timing for {product.name} ({activeColorwayGroup.name}).
                  </p>
                </div>
              ) : (
                chatMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={cn(
                      "flex flex-col",
                      msg.isCurrentUser ? "items-end" : "items-start",
                    )}
                  >
                    <div
                      className={cn(
                        "max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-6",
                        msg.isCurrentUser
                          ? "bg-(--color-brand) text-white"
                          : "border border-(--color-border) bg-(--color-surface-secondary) text-(--color-text-primary)",
                      )}
                    >
                      <p className="whitespace-pre-wrap break-words">{msg.body}</p>
                    </div>
                    <span className="mt-1 text-[10px] text-(--color-text-muted)">
                      {msg.senderName} · {formatMessageTime(msg.createdAt)}
                    </span>
                  </div>
                ))
              )}
            </div>

            {chatAuthenticated && (
              <form
                onSubmit={handleSendChatMessage}
                className="flex items-center gap-2 border-t border-(--color-border) px-4 py-3"
              >
                <input
                  type="text"
                  value={chatDraft}
                  onChange={(event) => setChatDraft(event.target.value)}
                  placeholder={`Message ${activeSeller.storeName}...`}
                  aria-label={`Message ${activeSeller.storeName}`}
                  maxLength={2000}
                  disabled={chatSending}
                  className="h-11 min-w-0 flex-1 rounded-full border border-(--color-input-border) bg-(--color-input-background) px-4 text-sm text-(--color-input-text) outline-none placeholder:text-(--color-input-placeholder) focus:border-(--color-brand)"
                />
                <button
                  type="submit"
                  disabled={chatSending || !chatDraft.trim()}
                  aria-label="Send message"
                  className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full bg-(--color-brand) text-white transition hover:bg-(--color-brand-hover) disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {chatSending ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Send className="size-4" />
                  )}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Fullscreen Image Lightbox */}
      {zoomOpen && lightboxItem?.src && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Inspect ${lightboxItem.title}`}
          className="fixed inset-0 z-[100] grid place-items-center bg-black/90 p-4 backdrop-blur-sm"
          onClick={() => setZoomOpen(false)}
        >
          <button
            type="button"
            aria-label="Close image zoom"
            onClick={() => setZoomOpen(false)}
            className="absolute right-4 top-4 z-20 grid size-11 place-items-center rounded-full border border-white/15 bg-white/10 text-white hover:bg-white/20"
          >
            <X className="size-5" />
          </button>
          {lightboxItems.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Previous image"
                onClick={(event) => {
                  event.stopPropagation();
                  moveLightbox(-1);
                }}
                className="absolute left-3 top-1/2 z-20 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20 sm:left-8"
              >
                <ChevronLeft className="size-6" />
              </button>
              <button
                type="button"
                aria-label="Next image"
                onClick={(event) => {
                  event.stopPropagation();
                  moveLightbox(1);
                }}
                className="absolute right-3 top-1/2 z-20 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20 sm:right-8"
              >
                <ChevronRight className="size-6" />
              </button>
            </>
          )}
          <div
            className="relative h-[85dvh] w-full max-w-6xl touch-pan-y select-none"
            onClick={(event) => event.stopPropagation()}
            onPointerDown={(event) => {
              lightboxPointerStartX.current = event.pointerType === "mouse" ? event.clientX : null;
            }}
            onPointerUp={(event) => {
              if (lightboxPointerStartX.current === null) return;
              const deltaX = event.clientX - lightboxPointerStartX.current;
              lightboxPointerStartX.current = null;
              if (Math.abs(deltaX) >= 40) moveLightbox(deltaX < 0 ? 1 : -1);
            }}
            onTouchStart={(event) => {
              if (event.touches.length !== 1) return;
              lightboxTouchStartX.current = event.touches[0].clientX;
              lightboxTouchStartY.current = event.touches[0].clientY;
            }}
            onTouchEnd={(event) => {
              if (lightboxTouchStartX.current === null || lightboxTouchStartY.current === null) return;
              const touch = event.changedTouches[0];
              const deltaX = touch.clientX - lightboxTouchStartX.current;
              const deltaY = touch.clientY - lightboxTouchStartY.current;
              lightboxTouchStartX.current = null;
              lightboxTouchStartY.current = null;
              if (Math.abs(deltaX) >= 35 && Math.abs(deltaX) > Math.abs(deltaY)) {
                moveLightbox(deltaX < 0 ? 1 : -1);
              }
            }}
          >
            <Image
              src={lightboxItem.src}
              alt={`${lightboxItem.title} enlarged`}
              fill
              sizes="100vw"
              unoptimized={shouldUnoptimizeImage(lightboxItem.src)}
              className="object-contain"
            />
          </div>
          {lightboxItem.title && (
            <p className="absolute bottom-4 left-1/2 z-20 max-w-[80vw] -translate-x-1/2 truncate rounded-full bg-black/55 px-4 py-2 text-sm text-white backdrop-blur">
              {lightboxItem.title}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
