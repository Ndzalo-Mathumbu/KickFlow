export const ConverseLogoWhite =
  "https://d1kwz9lny18c3r.cloudfront.net/images/ConverseLogoWhite-removebg.png";

export const PumaLogoWhite =
  "https://d1kwz9lny18c3r.cloudfront.net/images/pumaLogoWhite-removebg.png";

export const NikeLogoWhite =
  "https://d1kwz9lny18c3r.cloudfront.net/images/nikeLogoWhite-removebg.png";

export const NewBLogoWhite =
  "https://d1kwz9lny18c3r.cloudfront.net/images/newBalanceLogoWhite-removebg.png";

export const AdidasLogoWhite =
  "https://d1kwz9lny18c3r.cloudfront.net/images/Adidas_Logo_white-removebg.png";

export const noAvatarIconDark =
  "https://d1kwz9lny18c3r.cloudfront.net/images/no_avatar_image_dark_mode.png-removebg.png";

export const noAvatarIconLight =
  "https://d1kwz9lny18c3r.cloudfront.net/images/no_avatar_image_light_mode-removebg.png";

export const KickflowDarkModeLogo =
  "https://d1kwz9lny18c3r.cloudfront.net/images/KICKFLOW%20DARK%20MODE%20LOGO.png";

export const KickflowLightModeLogo =
  "https://d1kwz9lny18c3r.cloudfront.net/images/KICKFLOW%20LIGHT%20MODE%20LOGO%20(1).png";

export const KickflowLightModeIcon =
  "https://d1kwz9lny18c3r.cloudfront.net/images/kickflowIcon_lightMode_official-removebg.png";

export const KickflowDarkModeIcon =
  "https://d1kwz9lny18c3r.cloudfront.net/images/kickflowIcon_darkMode_official-removebg.png";

// Keep the shop toolbar and its mobile header summary in sync with the URL filters.
export const countActiveShopFilters = (searchParams) =>
  ["brand", "colour", "category", "size", "price", "stock", "sale", "min_price", "max_price", "search"]
    .reduce((count, key) => count + searchParams.getAll(key).length, 0);
