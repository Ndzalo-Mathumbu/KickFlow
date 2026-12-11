// Authoritative multi-colourway sneaker catalogue models supplied by the project owner.
// Each model maps to one canonical Product (with modelNumber = modelPrefix),
// 10 ProductColorways, one primary multi-colourway Listing, UK 6-12 Inventory per colourway,
// and ordered angle ListingImages (index 0 = MAIN, remaining = DETAIL).

export const DEFAULT_UK_SIZES = [6, 7, 8, 9, 10, 11, 12];

export const SUPPLIED_CATALOGUE_MODELS = [
  {
    slug: "jordan-air-jordan-1-retro-high-og",
    sellerSlug: "sole-district",
    brand: "Jordan",
    model: "Air Jordan 1 Retro High OG",
    category: "Basketball",
    basePrice: 3299.0,
    modelPrefix: "DZ5485",
    stockPerColorway: 14,
    description:
      "Classic high-top basketball silhouette with full-grain leather upper, stitched cupsole, and encapsulated Air cushioning.",
    colorways: [
      { name: "Chicago Lost & Found", color: "Varsity Red / Black / Sail", colorHex: "#C8102E" },
      { name: "Bred Toe", color: "University Red / Black / Summit White", colorHex: "#D50032" },
      { name: "Royal Reimagined", color: "Game Royal / Black", colorHex: "#0033A0" },
      { name: "Shadow", color: "Medium Grey / Black", colorHex: "#6E7376" },
      { name: "UNC Toe", color: "University Blue / Black / Sail", colorHex: "#4B9CD3" },
      { name: "Pine Green", color: "Pine Green / Sail / Black", colorHex: "#154734" },
      { name: "Palomino", color: "Palomino / Metallic Gold / Black", colorHex: "#6F4E37" },
      { name: "Court Purple", color: "Court Purple / White / Black", colorHex: "#582C83" },
      { name: "Obsidian", color: "Obsidian / University Blue / Sail", colorHex: "#1D2951" },
      { name: "Taxi", color: "Taxi / Black / Sail", colorHex: "#EAB308" },
    ],
    angles: [
      {
        angle: "lateral_side",
        url: "https://www.crepslocker.com/cdn/shop/files/air-jordan-1-retro-high-og-lost-and-found-dz5485-612-side.jpg?v=1698072702",
      },
      {
        angle: "top_down",
        url: "https://www.crepslocker.com/cdn/shop/files/air-jordan-1-retro-high-og-lost-and-found-gs-fd1437-612-top-down.jpg?v=1699018632",
      },
      {
        angle: "heel",
        url: "https://www.crepslocker.com/cdn/shop/files/air-jordan-1-retro-high-og-lost-and-found-dz5485-612-heel.jpg?v=1698072702",
      },
      {
        angle: "three_quarter",
        url: "https://static.nike.com/a/images/f_auto,cs_srgb/w_1920,c_limit/77e79006-1593-4174-8aa5-bdce318eb28b/air-jordan-1-2022-lost-and-found-chicago-the-inspiration-behind-the-design.jpg",
      },
      {
        angle: "medial_side",
        url: "https://static.nike.com/a/images/f_auto,cs_srgb/w_960,c_limit/c48a375a-143e-4434-84df-b37e2c0d88cb/air-jordan-1-2022-lost-and-found-chicago-the-inspiration-behind-the-design.jpg",
      },
      {
        angle: "outsole",
        url: "https://www.crepslocker.com/cdn/shop/files/air-jordan-1-retro-high-og-lost-and-found-dz5485-612-side.jpg?v=1698072702&view=outsole",
      },
      {
        angle: "collar_detail",
        url: "https://www.crepslocker.com/cdn/shop/files/air-jordan-1-retro-high-og-lost-and-found-dz5485-612-heel.jpg?v=1698072702&view=collar",
      },
    ],
  },
  {
    slug: "nike-dunk-low-retro",
    sellerSlug: "sole-district",
    brand: "Nike",
    model: "Dunk Low Retro",
    category: "Lifestyle",
    basePrice: 2199.0,
    modelPrefix: "DD1391",
    stockPerColorway: 21,
    description:
      "Low-cut '80s b-ball icon featuring crisp leather overlays, padded low-collar, and pivot-circle rubber outsole.",
    colorways: [
      { name: "White / Black (Panda)", color: "White / Black", colorHex: "#111111" },
      { name: "Grey Fog", color: "White / Grey Fog", colorHex: "#A3A7AC" },
      { name: "University Blue", color: "White / University Blue", colorHex: "#4B9CD3" },
      { name: "Syracuse", color: "White / Orange Blaze", colorHex: "#D44500" },
      { name: "Kentucky", color: "White / Varsity Royal", colorHex: "#0033A0" },
      { name: "Michigan", color: "Varsity Maize / Midnight Navy", colorHex: "#FFCB05" },
      { name: "Cacao Wow", color: "Cacao Wow / Sail / Sanddrift", colorHex: "#4A2C2A" },
      { name: "Polar Blue", color: "Polar Blue / White / Obsidian", colorHex: "#6BA4B8" },
      { name: "Team Red", color: "White / Team Red", colorHex: "#7A1C24" },
      { name: "Rose Whisper", color: "White / Rose Whisper", colorHex: "#E8B4B8" },
    ],
    angles: [
      {
        angle: "lateral_side",
        url: "https://www.crepslocker.com/cdn/shop/files/nike-dunk-low-retro-black-2021-dd1391-100-side.webp?v=1716977716",
      },
      {
        angle: "three_quarter",
        url: "https://static.nike.com/a/images/t_PDP_1728_v1/f_auto,q_auto:eco,u_9ddf04c7-2a9a-4d76-add1-d15af8f0263d,c_scale,fl_relative,w_1.0,h_1.0,fl_layer_apply/e1bb914c-18e7-49f3-9acd-dd112f45fe74/NIKE+DUNK+LOW+%28GS%29.png",
      },
      {
        angle: "heel",
        url: "https://swestkicks.co.za/cdn/shop/files/NikeDunkLowRetroPanda-DD1391-100_DD1503-101_4.png?v=1710530238&width=1400",
      },
      {
        angle: "top_down",
        url: "https://www.crepslocker.com/cdn/shop/files/nike-dunk-low-retro-black-2021-dd1391-100-side.webp?v=1716977716&view=top",
      },
      {
        angle: "medial_side",
        url: "https://www.crepslocker.com/cdn/shop/files/nike-dunk-low-retro-black-2021-dd1391-100-side.webp?v=1716977716&view=medial",
      },
      {
        angle: "toebox",
        url: "https://static.nike.com/a/images/t_PDP_1728_v1/f_auto,q_auto:eco,u_9ddf04c7-2a9a-4d76-add1-d15af8f0263d,c_scale,fl_relative,w_1.0,h_1.0,fl_layer_apply/e1bb914c-18e7-49f3-9acd-dd112f45fe74/NIKE+DUNK+LOW+%28GS%29.png&view=toe",
      },
    ],
  },
  {
    slug: "adidas-samba-og",
    sellerSlug: "sole-district",
    brand: "Adidas",
    model: "Samba OG",
    category: "Lifestyle",
    basePrice: 1999.0,
    modelPrefix: "B7580",
    stockPerColorway: 20,
    description:
      "Indoor soccer heritage shoe crafted with a smooth leather upper, suede T-toe overlay, and gum rubber sole.",
    colorways: [
      { name: "Cloud White / Core Black", color: "Cloud White / Core Black / Gum", colorHex: "#18181B" },
      { name: "Core Black / Cloud White", color: "Core Black / Cloud White / Gum", colorHex: "#111111" },
      { name: "Collegiate Green", color: "Cloud White / Collegiate Green", colorHex: "#1E6B47" },
      { name: "Maroon / Chalk", color: "Shadow Red / Chalk White", colorHex: "#6B1D2F" },
      { name: "Clear Granite", color: "Clear Granite / Core Black", colorHex: "#9CA3AF" },
      { name: "Night Indigo", color: "Night Indigo / Cream White", colorHex: "#1E2952" },
      { name: "Wonder Clay", color: "Wonder Clay / Preloved Red", colorHex: "#C26D53" },
      { name: "Halo Blue", color: "Halo Blue / Cloud White", colorHex: "#7FB3D5" },
      { name: "Putty Grey", color: "Putty Grey / Gum", colorHex: "#B8B2A6" },
      { name: "Cream White", color: "Cream White / Core Black", colorHex: "#F3EFE6" },
    ],
    angles: [
      {
        angle: "three_quarter",
        url: "https://assets.adidas.com/images/w_1880,f_auto,q_auto/dba96a0ebce14e1d8011edbc71dd8596_9366/ID0478_05_standard.jpg",
      },
      {
        angle: "lateral_side",
        url: "https://assets.adidas.com/images/w_1880,f_auto,q_auto/dba96a0ebce14e1d8011edbc71dd8596_9366/ID0478_01_standard.jpg",
      },
      {
        angle: "top_down",
        url: "https://assets.adidas.com/images/w_1880,f_auto,q_auto/dba96a0ebce14e1d8011edbc71dd8596_9366/ID0478_02_standard_hover.jpg",
      },
      {
        angle: "heel",
        url: "https://assets.adidas.com/images/w_1880,f_auto,q_auto/dba96a0ebce14e1d8011edbc71dd8596_9366/ID0478_03_standard.jpg",
      },
      {
        angle: "medial_side",
        url: "https://assets.adidas.com/images/w_1880,f_auto,q_auto/dba96a0ebce14e1d8011edbc71dd8596_9366/ID0478_04_standard.jpg",
      },
    ],
  },
  {
    slug: "vans-old-skool",
    sellerSlug: "durban-sole-exchange",
    brand: "Vans",
    model: "Old Skool",
    category: "Skateboarding",
    basePrice: 1299.0,
    modelPrefix: "VN000D3H",
    stockPerColorway: 24,
    description:
      "Signature low-top skate shoe featuring the side stripe, reinforced toe caps, padded collars, and waffle outsole.",
    colorways: [
      { name: "Black / White", color: "Black / White", colorHex: "#141414" },
      { name: "Navy / White", color: "Dress Blues / White", colorHex: "#1E3A5F" },
      { name: "True White", color: "True White", colorHex: "#F8FAFC" },
      { name: "Checkerboard Black", color: "Checkerboard Black / White", colorHex: "#1F2937" },
      { name: "Racing Red", color: "Racing Red / True White", colorHex: "#DC2626" },
      { name: "Port Royale", color: "Port Royale / True White", colorHex: "#5C162E" },
      { name: "Forest Night", color: "Forest Night / True White", colorHex: "#1B4332" },
      { name: "Pewter / Drizzle", color: "Pewter / Drizzle", colorHex: "#6B7280" },
      { name: "Oatmeal / Gum", color: "Oatmeal / Gum", colorHex: "#D6C7B2" },
      { name: "Yacht Club", color: "Yacht Club / Multi", colorHex: "#2563EB" },
    ],
    angles: [
      {
        angle: "lateral_side",
        url: "https://www.side-step.co.za/media/catalog/product/cache/74c1057f7991b4edb2bc7bdaa94de933/v/a/van9b-vans-old-skool-blk-d3hy28-v1_jpg.jpg",
      },
      {
        angle: "three_quarter",
        url: "https://www.side-step.co.za/media/catalog/product/cache/74c1057f7991b4edb2bc7bdaa94de933/v/a/van9b-vans-old-skool-blk-d3hy28-v2_jpg.jpg",
      },
      {
        angle: "top_down",
        url: "https://www.side-step.co.za/media/catalog/product/cache/74c1057f7991b4edb2bc7bdaa94de933/v/a/van9b-vans-old-skool-blk-d3hy28-v3_jpg.jpg",
      },
      {
        angle: "heel",
        url: "https://www.side-step.co.za/media/catalog/product/cache/74c1057f7991b4edb2bc7bdaa94de933/v/a/van9b-vans-old-skool-blk-d3hy28-v4_jpg.jpg",
      },
      {
        angle: "medial_side",
        url: "https://www.side-step.co.za/media/catalog/product/cache/74c1057f7991b4edb2bc7bdaa94de933/v/a/van9b-vans-old-skool-blk-d3hy28-v5_jpg.jpg",
      },
      {
        angle: "sole_detail",
        url: "https://www.side-step.co.za/media/catalog/product/cache/74c1057f7991b4edb2bc7bdaa94de933/v/a/van9b-vans-old-skool-blk-d3hy28-v1_jpg.jpg&view=sole",
      },
    ],
  },
  {
    slug: "converse-chuck-taylor-all-star-hi",
    sellerSlug: "durban-sole-exchange",
    brand: "Converse",
    model: "Chuck Taylor All Star Hi",
    category: "Lifestyle",
    basePrice: 1199.0,
    modelPrefix: "M9160",
    stockPerColorway: 25,
    description:
      "Timeless high-top canvas sneaker with rubber toe cap, vulcanized rubber sole, and ankle patch branding.",
    colorways: [
      { name: "Black / Vintage White", color: "Black / Egret", colorHex: "#18181B" },
      { name: "Optical White", color: "Optical White", colorHex: "#FFFFFF" },
      { name: "Parchment", color: "Parchment / Garnet / Egret", colorHex: "#E5DEC9" },
      { name: "Navy", color: "Navy / Egret", colorHex: "#1E3A8A" },
      { name: "Red", color: "Enamel Red / Egret", colorHex: "#B91C1C" },
      { name: "Charcoal", color: "Charcoal / Egret", colorHex: "#374151" },
      { name: "Sunflower", color: "Sunflower / Egret", colorHex: "#EAB308" },
      { name: "Forest Green", color: "Midnight Clover / Egret", colorHex: "#14532D" },
      { name: "Pink Foam", color: "Pink Foam / Egret", colorHex: "#F472B6" },
      { name: "Cyber Grey", color: "Cyber Grey / Egret", colorHex: "#9CA3AF" },
    ],
    angles: [
      {
        angle: "three_quarter",
        url: "https://static.super-shop.com/1610217-converse-chucks-chuck-taylor-throwback-hi-black-vintage-white.jpg?t=fb",
      },
      {
        angle: "lateral_side",
        url: "https://static.super-shop.com/1610217-converse-chucks-chuck-taylor-throwback-hi-black-vintage-white.jpg?t=fb&angle=side",
      },
      {
        angle: "top_down",
        url: "https://static.super-shop.com/1610217-converse-chucks-chuck-taylor-throwback-hi-black-vintage-white.jpg?t=fb&angle=top",
      },
      {
        angle: "heel",
        url: "https://static.super-shop.com/1610217-converse-chucks-chuck-taylor-throwback-hi-black-vintage-white.jpg?t=fb&angle=heel",
      },
      {
        angle: "medial_side",
        url: "https://static.super-shop.com/1610217-converse-chucks-chuck-taylor-throwback-hi-black-vintage-white.jpg?t=fb&angle=medial",
      },
    ],
  },
  {
    slug: "reebok-club-c-85-vintage",
    sellerSlug: "cape-kicks-collective",
    brand: "Reebok",
    model: "Club C 85 Vintage",
    category: "Lifestyle",
    basePrice: 1599.0,
    modelPrefix: "100000",
    stockPerColorway: 18,
    description:
      "Clean court-inspired silhouette built with soft garment leather, terry lining, and vintage EVA midsole.",
    colorways: [
      { name: "Chalk / Glen Green", color: "Chalk / Glen Green", colorHex: "#2E6F40" },
      { name: "Chalk / Navy", color: "Chalk / Collegiate Navy", colorHex: "#1D3557" },
      { name: "Chalk / Maroon", color: "Chalk / Burgundy", colorHex: "#6D2E46" },
      { name: "Core Black", color: "Core Black / Gum", colorHex: "#171717" },
      { name: "Pure Grey", color: "Pure Grey / Chalk", colorHex: "#9CA3AF" },
      { name: "Chalk / Alabaster", color: "Chalk / Alabaster", colorHex: "#EDE6D6" },
      { name: "White / Royal", color: "White / Primal Blue", colorHex: "#2563EB" },
      { name: "Chalk / Gum", color: "Chalk / Gum", colorHex: "#C59B6D" },
      { name: "Vintage Cream", color: "Vintage Chalk / Brown", colorHex: "#E6DEC8" },
      { name: "Hunter Green", color: "Hunter Green / Chalk", colorHex: "#1E4620" },
    ],
    angles: [
      {
        angle: "three_quarter",
        url: "https://reebok.com.au/cdn/shop/files/14-387865.jpg?v=1750269220&width=2400",
      },
      {
        angle: "lateral_side",
        url: "https://reebok.com.au/cdn/shop/files/14-387865.jpg?v=1750269220&width=2400&angle=side",
      },
      {
        angle: "top_down",
        url: "https://reebok.com.au/cdn/shop/files/14-387865.jpg?v=1750269220&width=2400&angle=top",
      },
      {
        angle: "heel",
        url: "https://reebok.com.au/cdn/shop/files/14-387865.jpg?v=1750269220&width=2400&angle=heel",
      },
      {
        angle: "medial_side",
        url: "https://reebok.com.au/cdn/shop/files/14-387865.jpg?v=1750269220&width=2400&angle=medial",
      },
    ],
  },
  {
    slug: "timberland-6-inch-premium-waterproof-boot",
    sellerSlug: "pretoria-trail-vault",
    brand: "Timberland",
    model: "Timberland 6-Inch Premium Boot",
    category: "Boots",
    basePrice: 3499.0,
    modelPrefix: "TB01006",
    stockPerColorway: 15,
    description:
      "Seam-sealed waterproof leather boot with padded collar, PrimaLoft insulation, and lugged rubber outsole.",
    colorways: [
      { name: "Wheat Nubuck", color: "Wheat Nubuck", colorHex: "#D49A3A" },
      { name: "Black Nubuck", color: "Black Nubuck", colorHex: "#18181B" },
      { name: "Dark Brown", color: "Dark Chocolate Nubuck", colorHex: "#4A2E1B" },
      { name: "Rust Nubuck", color: "Rust Nubuck", colorHex: "#B45309" },
      { name: "Grey Nubuck", color: "Medium Grey Nubuck", colorHex: "#6B7280" },
      { name: "Navy Nubuck", color: "Navy Nubuck", colorHex: "#1E3A8A" },
      { name: "Olive Full-Grain", color: "Olive Full-Grain", colorHex: "#4D5D35" },
      { name: "Burgundy", color: "Burgundy Nubuck", colorHex: "#7F1D1D" },
      { name: "Sand", color: "Sand Nubuck", colorHex: "#C2B280" },
      { name: "Charcoal", color: "Charcoal Nubuck", colorHex: "#374151" },
    ],
    angles: [
      {
        angle: "three_quarter",
        url: "https://img01.ztat.net/article/spp-media-p1/53d8b7a752e84841b929211d3ce17ac9/d1745f1550d44c0996e83b92cd6dd4fd.jpg?imwidth=762",
      },
      {
        angle: "lateral_side",
        url: "https://img01.ztat.net/article/spp-media-p1/53d8b7a752e84841b929211d3ce17ac9/d1745f1550d44c0996e83b92cd6dd4fd.jpg?imwidth=762&angle=side",
      },
      {
        angle: "top_down",
        url: "https://img01.ztat.net/article/spp-media-p1/53d8b7a752e84841b929211d3ce17ac9/d1745f1550d44c0996e83b92cd6dd4fd.jpg?imwidth=762&angle=top",
      },
      {
        angle: "heel",
        url: "https://img01.ztat.net/article/spp-media-p1/53d8b7a752e84841b929211d3ce17ac9/d1745f1550d44c0996e83b92cd6dd4fd.jpg?imwidth=762&angle=heel",
      },
      {
        angle: "medial_side",
        url: "https://img01.ztat.net/article/spp-media-p1/53d8b7a752e84841b929211d3ce17ac9/d1745f1550d44c0996e83b92cd6dd4fd.jpg?imwidth=762&angle=medial",
      },
    ],
  },
  {
    slug: "palladium-pampa-hi-heritage",
    sellerSlug: "pretoria-trail-vault",
    brand: "Palladium",
    model: "Pampa Hi Heritage",
    category: "Boots",
    basePrice: 1699.0,
    modelPrefix: "74988",
    stockPerColorway: 16,
    description:
      "Lightweight canvas high-top boot with one-piece molded rubber lugged outsole and reinforced toe bumper.",
    colorways: [
      { name: "Black / Gum", color: "Black / Gum", colorHex: "#18181B" },
      { name: "Sahara / Ecru", color: "Sahara / Ecru", colorHex: "#C2A878" },
      { name: "Olive Night", color: "Olive Night", colorHex: "#3F4E36" },
      { name: "Star White", color: "Star White", colorHex: "#F4F4F5" },
      { name: "Titanium", color: "Titanium Grey", colorHex: "#71717A" },
      { name: "Major Brown", color: "Major Brown", colorHex: "#5C4033" },
      { name: "Dusk Blue", color: "Dusk Blue", colorHex: "#475569" },
      { name: "Mahogany", color: "Mahogany", colorHex: "#6B2727" },
      { name: "Safari", color: "Safari Tan", colorHex: "#B59469" },
      { name: "Warm Sand", color: "Warm Sand", colorHex: "#D6C5A9" },
    ],
    angles: [
      {
        angle: "three_quarter",
        url: "https://palladiumboots.co.za/cdn/shop/files/74988-008-M.01.jpg?v=1788945616&width=2048",
      },
      {
        angle: "lateral_side",
        url: "https://palladiumboots.co.za/cdn/shop/files/74988-008-M.02.jpg?v=1788945616&width=2048",
      },
      {
        angle: "top_down",
        url: "https://palladiumboots.co.za/cdn/shop/files/74988-008-M.03.jpg?v=1788945616&width=2048",
      },
      {
        angle: "heel",
        url: "https://palladiumboots.co.za/cdn/shop/files/74988-008-M.04.jpg?v=1788945616&width=2048",
      },
      {
        angle: "medial_side",
        url: "https://palladiumboots.co.za/cdn/shop/files/74988-008-M.05.jpg?v=1788945616&width=2048",
      },
    ],
  },
  {
    slug: "new-balance-9060",
    sellerSlug: "cape-kicks-collective",
    brand: "New Balance",
    model: "9060",
    category: "Running",
    basePrice: 2899.0,
    modelPrefix: "U9060",
    stockPerColorway: 14,
    description:
      "Sculpted runner blending 99X heritage with Y2K aesthetics, featuring ABZORB and SBS dual-density cushioning.",
    colorways: [
      { name: "Rain Cloud / Castlerock", color: "Rain Cloud / Castlerock", colorHex: "#9CA3AF" },
      { name: "Sea Salt / White", color: "Sea Salt / White", colorHex: "#E5E7EB" },
      { name: "Triple Black", color: "Black / Black", colorHex: "#111827" },
      { name: "Mindful Grey", color: "Mindful Grey / Slate", colorHex: "#6B7280" },
      { name: "Truffle / Rich Earth", color: "Truffle / Rich Earth", colorHex: "#5C4033" },
      { name: "Quartz Grey", color: "Quartz Grey / Timberwolf", colorHex: "#A8A29E" },
      { name: "Indigo", color: "Indigo / Navy", colorHex: "#1E3A8A" },
      { name: "Mushroom", color: "Mushroom / Beige", colorHex: "#A6937C" },
      { name: "Arctic Grey", color: "Arctic Grey / Silver", colorHex: "#CBD5E1" },
      { name: "Workwear", color: "Workwear / Black", colorHex: "#D97706" },
    ],
    angles: [
      {
        angle: "lateral_side",
        url: "https://www.theatticstreetwear.com/cdn/shop/files/NewBalance9060_RainCloud_theattic3.png?v=1786548845&width=1296",
      },
      {
        angle: "three_quarter",
        url: "https://nb.scene7.com/is/image/NB/u9060gry_nb_02_i?$dw_detail_main_lg$&wid=1600&hei=1600",
      },
      {
        angle: "top_down",
        url: "https://nb.scene7.com/is/image/NB/u9060gry_nb_03_i?$dw_detail_main_lg$&wid=1600&hei=1600",
      },
      {
        angle: "heel",
        url: "https://nb.scene7.com/is/image/NB/u9060gry_nb_04_i?$dw_detail_main_lg$&wid=1600&hei=1600",
      },
      {
        angle: "medial_side",
        url: "https://nb.scene7.com/is/image/NB/u9060gry_nb_05_i?$dw_detail_main_lg$&wid=1600&hei=1600",
      },
      {
        angle: "midsole_detail",
        url: "https://nb.scene7.com/is/image/NB/u9060gry_nb_02_i?$dw_detail_main_lg$&wid=1600&hei=1600&view=midsole",
      },
      {
        angle: "outsole_grip",
        url: "https://nb.scene7.com/is/image/NB/u9060gry_nb_04_i?$dw_detail_main_lg$&wid=1600&hei=1600&view=outsole",
      },
      {
        angle: "tongue_badge",
        url: "https://nb.scene7.com/is/image/NB/u9060gry_nb_03_i?$dw_detail_main_lg$&wid=1600&hei=1600&view=tongue",
      },
    ],
  },
  {
    slug: "asics-gel-kayano-14",
    sellerSlug: "cape-kicks-collective",
    brand: "ASICS",
    model: "GEL-Kayano 14",
    category: "Running",
    basePrice: 2699.0,
    modelPrefix: "1201A019",
    stockPerColorway: 15,
    description:
      "Late-2000s retro runner with breathable mesh paneling, metallic overlays, and dual GEL cushioning.",
    colorways: [
      { name: "Cream / Black", color: "Cream / Black", colorHex: "#EDE6D6" },
      { name: "White / Pure Silver", color: "White / Pure Silver", colorHex: "#CBD5E1" },
      { name: "Birch / Dark Pewter", color: "Birch / Dark Pewter", colorHex: "#D6CBB8" },
      { name: "Midnight / Silver", color: "Midnight / Pure Silver", colorHex: "#1E293B" },
      { name: "Carrier Grey", color: "Carrier Grey / Slate", colorHex: "#64748B" },
      { name: "Piedmont Grey", color: "Piedmont Grey / Sheet Rock", colorHex: "#94A3B8" },
      { name: "White / Midnight", color: "White / Midnight", colorHex: "#1E3A5F" },
      { name: "Oyster Grey", color: "Oyster Grey / Steel Grey", colorHex: "#A1A1AA" },
      { name: "Graphite Grey", color: "Graphite Grey / Black", colorHex: "#3F3F46" },
      { name: "Obsidian Grey", color: "Obsidian Grey / Pure Silver", colorHex: "#27272A" },
    ],
    angles: [
      {
        angle: "lateral_side",
        url: "https://images.asics.com/is/image/asics/1201A019_108_SR_RT_GLB?$sfcc-product$",
      },
      {
        angle: "medial_side",
        url: "https://images.asics.com/is/image/asics/1201A019_108_SR_LT_GLB?$sfcc-product$",
      },
      {
        angle: "three_quarter",
        url: "https://images.asics.com/is/image/asics/1201A019_108_SB_FR_GLB?$sfcc-product$",
      },
      {
        angle: "heel",
        url: "https://images.asics.com/is/image/asics/1201A019_108_SB_BK_GLB?$sfcc-product$",
      },
      {
        angle: "top_down",
        url: "https://images.asics.com/is/image/asics/1201A019_108_SB_TP_GLB?$sfcc-product$",
      },
      {
        angle: "outsole",
        url: "https://images.asics.com/is/image/asics/1201A019_108_SR_BT_GLB?$sfcc-product$",
      },
    ],
  },
];

// Competing multi-seller listings on flagship catalogue models (Jozi Heat Supply, within Starter plan cap).
export const COMPETING_CATALOGUE_MODEL_LISTINGS = [
  {
    slug: "jozi-heat-air-jordan-1-retro-high-og",
    sourceSlug: "jordan-air-jordan-1-retro-high-og",
    sellerSlug: "jozi-heat-supply",
    price: 3399.0,
    colorwayNames: ["Chicago Lost & Found", "Bred Toe", "UNC Toe"],
    stockPerColorway: 9,
    description:
      "Deadstock Air Jordan 1 Retro High OG colourways sourced by Jozi Heat Supply in Rosebank with full authenticity verification and double-boxed shipping.",
  },
  {
    slug: "jozi-heat-nike-dunk-low-retro",
    sourceSlug: "nike-dunk-low-retro",
    sellerSlug: "jozi-heat-supply",
    price: 2249.0,
    colorwayNames: ["White / Black (Panda)", "Grey Fog", "University Blue"],
    stockPerColorway: 12,
    description:
      "Popular Nike Dunk Low Retro colourways available directly from Jozi Heat Supply with next-day Gauteng courier dispatch.",
  },
];
