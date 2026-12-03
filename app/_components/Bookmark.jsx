import { Bookmark as BookmarkIcn } from "lucide-react";
import { useEffect, useState } from "react";
import { BookmarkSneaker as BookmarkProduct } from "../_lib/actions";
import { getWishlistedSneaker } from "../_lib/actions";

const BookmarkSneaker = function ({
  className,
  onClick,
  sneakerID,
  sneakerWishlist,
  fillBookmarkicon,
}) {
  const [Bookmark, SetBookmark] = useState(sneakerWishlist);

  const handleBookmark = async function () {
    const isBookmarked = await BookmarkProduct(sneakerID);

    SetBookmark(isBookmarked);
    console.log(sneakerID, sneakerWishlist, fillBookmarkicon);
  };

  return (
    <div className="ml-auto">
      {
        <BookmarkIcn
          className={className}
          fill={
            Bookmark
              ? (className = fillBookmarkicon ?? `var(--color-brand-active)`)
              : "none"
          }
          stroke={(className = `var(--color-brand) `)}
          onClick={(e) => {
            (handleBookmark(), onClick?.(e));
          }}
        />
      }
    </div>
  );
};

export default BookmarkSneaker;
