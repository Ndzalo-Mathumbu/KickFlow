import { Bookmark as BookmarkIcn } from "lucide-react";
import { useState } from "react";

const BookmarkSneaker = function ({ className, onClick }) {
  const [Bookmark, SetBookmark] = useState(false);

  const handleBookmark = function () {
    SetBookmark((a) => !a);
  };

  return (
    <div className="ml-auto">
      {
        <BookmarkIcn
          className={className}
          fill={Bookmark ? (className = `var(--color-brand-active)`) : "none"}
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
