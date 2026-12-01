import { Bookmark as BookmarkIcn } from "lucide-react";
import { useState } from "react";
import { BookmarkSneaker as BookmarkProduct } from "../_lib/actions";

const BookmarkSneaker = function ({
  className,
  onClick,
  sneakerID,
  sneakerWishlist,
}) {
  const [Bookmark, SetBookmark] = useState(false);

  const handleBookmark = async function () {
    const isBookmarked = await BookmarkProduct(sneakerID);
    SetBookmark(isBookmarked);
    console.log(sneakerID, sneakerWishlist);
  };

  return (
    <div className="ml-auto">
      {
        <BookmarkIcn
          className={className}
          fill={
            sneakerWishlist || Bookmark
              ? (className = `var(--color-brand-active)`)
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
