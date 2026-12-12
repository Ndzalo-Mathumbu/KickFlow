import TrendingHero from "../_components/TrendingHero";
import TrendingLookbook from "../_components/TrendingLookbook";
import {
  getFallbackTrendingData,
  getTrendingPageData,
  pickInitialHeroSlideIndex,
} from "../_lib/trending-data";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Trending",
  description:
    "Discover the hottest sneakers on KickFlow right now — ranked by real 7-day views, wishlists, cart additions, and verified purchases.",
};

const HERO_SHOE_COUNT = 4;

export default async function TrendingPage() {
  const initialSlideIndex = pickInitialHeroSlideIndex(HERO_SHOE_COUNT);

  let rankings;
  try {
    rankings = await getTrendingPageData({ limit: 8 });
  } catch (error) {
    console.error("Failed to load live trending rankings, falling back to preview data:", error);
    rankings = getFallbackTrendingData();
  }

  return (
    <div className="mx-auto flex w-full max-w-7xl min-w-0 flex-col gap-10 overflow-x-clip pb-24 pt-2 sm:px-2 lg:pb-16">
      <TrendingHero initialSlideIndex={initialSlideIndex} />

      <TrendingLookbook
        windowDays={rankings.windowDays}
        trendingRightNow={rankings.trendingRightNow}
        gainingMomentum={rankings.gainingMomentum}
        mostAddedToCart={rankings.mostWanted.mostAddedToCart}
        mostWishlisted={rankings.mostWanted.mostWishlisted}
      />
    </div>
  );
}
