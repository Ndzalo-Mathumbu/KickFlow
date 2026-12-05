import { create } from "zustand";

export const useShopStore = create((set) => ({
  sneakers: [],
  isLoading: true,
  setSneakers: (sneakers) => set({ sneakers, isLoading: false }),
  setIsLoading: (isLoading) => set({ isLoading }),
}));
