"use client";
import gsap from "gsap";
import { Bookmark as BookmarkIcn } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { BookmarkSneaker as BookmarkProduct } from '../_lib/actions';
import { ErrorAlert } from './Notifications';

const BookmarkSneaker = function ({
  className,
  containerClassName,
  onClick,
  onToggle,
  sneakerID,
  sneakerWishlist,
  fillBookmarkicon,
  iconOnly = false,
}) {
  const [Bookmark, SetBookmark] = useState(Boolean(sneakerWishlist));
  const [prev, setPrev] = useState(sneakerWishlist);
  const [isPending, setIsPending] = useState(false);
  const labelRef = useRef(null);
  const tweenRef = useRef(null);
  const wrapperRef = useRef(null);

  if (sneakerWishlist !== prev) {
    setPrev(sneakerWishlist);
    SetBookmark(Boolean(sneakerWishlist));
  }

  useEffect(() => {
    if (iconOnly) return undefined;
    const labelEl = labelRef.current;
    const wrapperEl = wrapperRef.current;
    if (!labelEl || !wrapperEl) return;
    // Measure rendered text width before collapsing
    const naturalWidth = labelEl.scrollWidth;
    // Start collapsed so only the icon shows initially
    gsap.set(labelEl, { width: 0, opacity: 0, marginRight: 0, overflow: "hidden" });
    const expand = () => {
      if (tweenRef.current) tweenRef.current.kill();
      // Tween label width to its natural size and fade in
      tweenRef.current = gsap.to(labelEl, {
        width: naturalWidth, opacity: 1, marginRight: 6,
        duration: 0.2, ease: "power2.out", overwrite: true,
      });
    };
    const collapse = () => {
      if (tweenRef.current) tweenRef.current.kill();
      // Reverse: collapse label back to hidden
      tweenRef.current = gsap.to(labelEl, {
        width: 0, opacity: 0, marginRight: 0,
        duration: 0.16, ease: "power2.in", overwrite: true,
      });
    };
        wrapperEl.addEventListener("mouseenter", expand);
    wrapperEl.addEventListener("mouseleave", collapse);
    return () => {
      wrapperEl.removeEventListener("mouseenter", expand);
      wrapperEl.removeEventListener("mouseleave", collapse);
      if (tweenRef.current) tweenRef.current.kill();
    };
  }, [Bookmark, iconOnly]);

  const handleBookmark = async function () {
    if (isPending || sneakerID == null) return;
    const previous = Bookmark;
    SetBookmark(!previous);
    setIsPending(true);
    try {
      const isBookmarked = await BookmarkProduct(sneakerID);
      const resolved = Boolean(isBookmarked);
      SetBookmark(resolved);
      onToggle?.(resolved, sneakerID);
    } catch (error) {
      SetBookmark(previous);
      ErrorAlert(error?.message || "Could not update wishlist.");
    } finally {
      setIsPending(false);
    }
  };

  const cname = containerClassName ?? "ml-auto flex items-center justify-center";
  const labelText = Bookmark ? "Remove from Wishlist" : "Add to Wishlist";

  return (
    <div
      ref={wrapperRef}
      aria-label={labelText}
      aria-pressed={Bookmark}
      role="button"
      tabIndex={0}
      className={cname}
      onClick={(e) => { onClick?.(e); handleBookmark(); }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault(); onClick?.(e); handleBookmark();
        }
      }}
    >
      {!iconOnly && <span ref={labelRef}
        style={{ whiteSpace: "nowrap", display: "inline-block" }}
        className="text-[10px] font-semibold tracking-wide text-neutral-100"
        aria-hidden="true"
      >{labelText}</span>}
      <BookmarkIcn
        aria-hidden="true"
        className={className}
        fill={Bookmark ? (fillBookmarkicon ?? "var(--color-brand-active)") : "none"}
        stroke="var(--color-brand)"
      />
    </div>
  );
};

export default BookmarkSneaker;
