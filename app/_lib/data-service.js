import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

// Temporary deployment diagnostic: log only non-secret DATABASE_URL details.
const databaseUrl = process.env.DATABASE_URL;
try {
  const parsedDatabaseUrl = databaseUrl ? new URL(databaseUrl) : null;
  console.info("DATABASE_URL diagnostic", {
    exists: Boolean(databaseUrl),
    hostname: parsedDatabaseUrl?.hostname ?? null,
    port: parsedDatabaseUrl?.port ?? null,
  });
} catch {
  console.info("DATABASE_URL diagnostic", {
    exists: Boolean(databaseUrl),
    hostname: null,
    port: null,
    parseFailed: true,
  });
}

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
export const prisma = new PrismaClient({ adapter });

//Get User Data
export const getUser = async function (userID) {
  const user = await prisma.user.findUnique({ where: { id: Number(userID) } });
  return user;
};

//Get Product Data
export const getProduct = async function (productID) {
  const product = await prisma.product.findUnique({
    where: { id: Number(productID) },
  });
  if (!product) {
    throw new Error(`Product ${productID} does not exist 😕.`);
  }
  return product;
};

//Get Cart Data
export const getCart = async function (userID) {
  const cart = await prisma.cart.findUnique({
    where: { userID: Number(userID) },
  });
  return cart;
};

//Get CartItems Data
export const getCartItems = async function (productID, cartID) {
  const itemsInCart = await prisma.cartItems.findUnique({
    where: {
      cartID_productID: {
        productID: Number(productID),
        cartID: Number(cartID),
      },
    },
  });
  return itemsInCart;
};

//Find All Products In Cart For OrderItems
export const getAllCartitems = async function (userID) {
  const { id: cartID } = await getCart(Number(userID));
  const itemsInCart = await prisma.cartItems.findMany({
    where: { cartID: Number(cartID) },
    include: { product: true },
  });
  return itemsInCart;
};

//Get User Address
export const getUserAddress = async function (id) {
  const userAddress = await prisma.address.findFirst({
    where: { id: Number(id) },
  });
  return userAddress;
};

//Find the first address created by user so it's the one in order by default
export const getFirstCreatedAddress = async function (userID) {
  const firstUserAddress = await prisma.address.findFirst({
    orderBy: { createdAt: "asc" },
    where: { userID: Number(userID) },
  });
  return firstUserAddress;
};

// Get duplicated address
export const getDuplicateAddress = async function (
  country,
  postalCode,
  city,
  street,
  userID,
) {
  const addressExist = await prisma.address.findFirst({
    where: { country, postalCode, city, street, userID },
  });
  return addressExist;
};

export const getTotalProductPrice = async function (userID) {
  const { id: cartID } = await getCart(Number(userID));
  const totalPrice = await prisma.cart.findUnique({
    where: { id: Number(cartID) },
    include: { items: { include: { product: true } } },
  });

  const accumulatedPrice = totalPrice.items.reduce((accum, cur) => {
    return accum + cur.product.price * cur.quantity;
  }, 0);

  return accumulatedPrice;
};

export const getOrder = async function (userID) {
  const orderAvailable = await prisma.order.findUnique({ where: { userID } });
  return orderAvailable;
};

//get all products
export const getProducts = async function (
  brand = [],
  category = [],
  colour = [],
  size = [],
  min_Price,
  max_Price,
  stock = [],
  sale = `All`,
  searchedSneaker,
) {
  const where = {};

  if (brand.length > 0) {
    where.brand = {
      in: brand,
    };
    return await prisma.product.findMany({ where });
  }

  if (category.length > 0) {
    where.category = {
      in: category,
    };
    return await prisma.product.findMany({ where });
  }

  if (colour.length > 0) {
    return await prisma.product.findMany({
      where: {
        color: {
          in: colour,
        },
      },
    });
  }

  if (size.length > 0) {
    where.size = {
      hasSome: size.map((a) => +a),
    };
    return await prisma.product.findMany({ where });
  }

  if (min_Price > 0) {
    return await prisma.product.findMany({
      where: {
        price: {
          gte: +min_Price,
          lte: +max_Price,
        },
      },
    });
  }

  if (stock.length > 0) {
    where.stock = {
      in: stock,
    };
    return await prisma.product.findMany({ where });
  }

  if (sale === `All`) {
    return await prisma.product.findMany();
  }

  if (sale === `On sale`) {
    return await prisma.product.findMany({
      where: {
        sale: true,
      },
    });
  }

  if (sale === `Not on sale`) {
    return await prisma.product.findMany({
      where: {
        sale: false,
      },
    });
  }

  if (
    brand.length === 0 &&
    category.length === 0 &&
    colour.length === 0 &&
    size.length === 0 &&
    stock.length === 0
  ) {
    const products = await prisma.product.findMany();
    return products;
  }
  /*  if (searchedSneaker) {
    const sneaker = await prisma.product.findMany({
      where: {
        brand: { contains: searchedSneaker, mode: "insensitive" },
      },
    });
    if (!sneaker) {
      return `Sneaker Not Found`;
    }
    return sneaker;
  } */
};
