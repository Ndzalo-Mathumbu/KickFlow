import { create } from "zustand";

export const SHOP_PAGE_SIZE = 12;

export function parseShopPageNumber(value) {
  const page = Number(value);
  return Number.isSafeInteger(page) && page > 0 ? page : 1;
}

export function getShopPaginationRange(totalCount, pageParam, pageSize = SHOP_PAGE_SIZE) {
  const safeTotal = Math.max(0, Number(totalCount) || 0);
  const totalPages = Math.max(1, Math.ceil(safeTotal / pageSize));
  const requestedPage = parseShopPageNumber(pageParam);
  const visiblePage = Math.min(requestedPage, totalPages);
  const firstVisibleItem = safeTotal === 0 ? 0 : (visiblePage - 1) * pageSize + 1;
  const lastVisibleItem = Math.min(visiblePage * pageSize, safeTotal);
  const displayedCount = safeTotal === 0 ? 0 : lastVisibleItem - firstVisibleItem + 1;

  return {
    totalCount: safeTotal,
    totalPages,
    visiblePage,
    firstVisibleItem,
    lastVisibleItem,
    displayedCount,
    rangeLabel:
      safeTotal === 0
        ? "0 of 0"
        : `${firstVisibleItem}–${lastVisibleItem} of ${safeTotal}`,
  };
}

export const useShopStore = create((set) => ({
  sneakers: [],
  isLoading: true,
  setSneakers: (sneakers) => set({ sneakers, isLoading: false }),
  setIsLoading: (isLoading) => set({ isLoading }),
}));
