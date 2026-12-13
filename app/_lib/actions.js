"use server";
import { redirect } from "next/navigation";
import {
  getAllCartitems,
  getCart,
  getCartItems,
  getDuplicateAddress,
  getFirstCreatedAddress,
  getOrder,
  getProduct,
  getTotalProductPrice,
  getUser,
  getUserAddress,
  isValidMediaUrl,
  MAX_EXTRA_PHOTOS,
  prisma,
  syncListingStockStatus,
} from "./data-service";
import { createCheckoutSession } from "./stripe";
import {
  allocateSellerCouponDiscountToItems,
  buildCartSnapshot,
  normalizeCouponCode,
  validateCouponForSellerItems,
} from "./cart-service";
import {
  cartAddressSchema,
  extractZodFieldErrors,
  promoCodeSchema,
} from "./cart-validation";
import { getSafeServerSession } from "../_lib/auth";
import {
  confirmCognitoForgotPassword,
  confirmCognitoSignUp,
  initiateCognitoForgotPassword,
  isCognitoConfigured,
  resendCognitoConfirmationCode,
  signUpCognitoUser,
} from "./cognito";
import z from "zod";
import bcrypt from "bcryptjs";
import { ResetPasswordEmail, VerifyEmail, WelcomeEmail } from "./email";
import { addMinutes } from "date-fns";

// Resolves the authenticated database user for actions and rejects expired sessions or deleted accounts.
const getCurrentUser = async function () {
  const session = await getSafeServerSession();
  const userID = Number(session?.user?.id);

  if (!Number.isInteger(userID)) {
    throw new Error("You must be signed in to perform this action 😕.");
  }

  const user = await getUser(userID);
  if (!user) {
    throw new Error(
      "Your account no longer exists. Please sign out and sign in again 😕.",
    );
  }

  return { session, user, userID };
};

// Confirms that a protected administrative action is being run by a user with the schema's ADMIN role.
const requireAdmin = async function () {
  const context = await getCurrentUser();
  if (context.user.role !== "ADMIN") throw new Error("Administrator access is required.");
  return context;
};

// Give the navbar real account and cart data without adding a second API endpoint.
export const getNavigationData = async function () {
  const session = await getSafeServerSession();
  const userID = Number(session?.user?.id);
  if (!Number.isInteger(userID)) return { user: null, cartCount: 0 };

  try {
    const user = await prisma.user.findUnique({
      where: { id: userID },
      select: { name: true, email: true, avatar: true },
    });
    if (!user) return { user: null, cartCount: 0 };

    // Prefer the profile's saved avatar, then use the provider image carried by the session.
    const navigationUser = {
      ...user,
      email: user.email || session?.user?.email || null,
      avatar: user.avatar || session?.user?.image || null,
    };

    const cart = await getCart(userID);
    if (!cart) return { user: navigationUser, cartCount: 0 };

    const cartQuantity = await prisma.cartItems.aggregate({
      where: { cartID: cart.id },
      _sum: { quantity: true },
    });

    return { user: navigationUser, cartCount: cartQuantity._sum.quantity ?? 0 };
  } catch (error) {
    console.error("Unable to load navigation account and cart data:", error);
    return { user: null, cartCount: 0 };
  }
};

// Updates the signed-in user's display name without altering email identity or roles.
export const updateUser = async function () {
  const { session, userID } = await getCurrentUser();
  const nextName = typeof session?.user?.name === "string" ? session.user.name.trim() : "";
  if (nextName.length < 2) return;

  await prisma.user.update({
    where: { id: userID },
    data: { name: nextName },
  });
};

// Prevents the old bulk debug action from granting ADMIN to every account; no bulk role workflow exists in the application.
export const updateUsers = async function () {
  await requireAdmin();
  throw new Error("Bulk user updates are not supported by the current account workflow.");
};

const generateVerificationToken = async function (email) {
  const verificationToken = crypto.randomUUID();
  await prisma.user.update({
    where: { email },
    data: { verificationToken },
  });
  return verificationToken;
};

const generateForgotPasswordVerificationToken = function () {
  const verificationToken = crypto.randomUUID();
  return verificationToken;
};

// Registers a new KickFlow user directly in Amazon Cognito and triggers a 6-digit email verification code.
export const signUpWithCognito = async function (formData) {
  const dataFromForm = {
    fullName: String(formData.get("fullName") ?? "").trim(),
    email: String(formData.get("email") ?? "").trim().toLowerCase(),
    password: String(formData.get("password") ?? ""),
    confirmPassword: String(formData.get("confirmPassword") ?? ""),
  };

  const signUpSchema = z
    .object({
      fullName: z
        .string()
        .min(2, "Full name must be at least 2 characters.")
        .max(120, "Full name is too long."),
      email: z.string().email("Please enter a valid email address."),
      password: z
        .string()
        .min(8, "Password must be at least 8 characters.")
        .regex(/[A-Z]/, "Password must include an uppercase letter.")
        .regex(/[a-z]/, "Password must include a lowercase letter.")
        .regex(/[0-9]/, "Password must include a number.")
        .regex(/[^A-Za-z0-9]/, "Password must include a special character."),
      confirmPassword: z.string().min(1, "Please confirm your password."),
    })
    .refine((data) => data.password === data.confirmPassword, {
      message: "Passwords do not match.",
      path: ["confirmPassword"],
    });

  const parsed = signUpSchema.safeParse(dataFromForm);
  if (!parsed.success) {
    const fieldErrors = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] || "form");
      if (!fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return {
      success: false,
      message: parsed.error.issues[0]?.message || "Please check the form fields.",
      fieldErrors,
    };
  }

  if (!isCognitoConfigured()) {
    return {
      success: false,
      message: "Registration is temporarily unavailable. Please try again later.",
    };
  }

  try {
    const result = await signUpCognitoUser({
      fullName: parsed.data.fullName,
      email: parsed.data.email,
      password: parsed.data.password,
    });

    return {
      success: true,
      email: parsed.data.email,
      userConfirmed: Boolean(result.UserConfirmed),
      message: result.UserConfirmed
        ? "Account created! Signing you in..."
        : `We sent a 6-digit verification code to ${parsed.data.email}.`,
    };
  } catch (error) {
    const errorName = error?.name || "";
    if (errorName === "UsernameExistsException") {
      // If the user previously started signing up in Cognito but never verified their email,
      // Cognito holds them in UNCONFIRMED state (not yet in Prisma). Resend a fresh 6-digit OTP
      // so they can complete verification right away instead of getting stuck.
      try {
        await resendCognitoConfirmationCode(parsed.data.email);
        return {
          success: true,
          email: parsed.data.email,
          userConfirmed: false,
          resentUnconfirmed: true,
          message: `This email is awaiting verification. We sent a fresh 6-digit code to ${parsed.data.email}.`,
        };
      } catch (resendError) {
        const resendErrName = resendError?.name || "";
        if (
          resendErrName === "LimitExceededException" ||
          resendErrName === "TooManyRequestsException"
        ) {
          return {
            success: false,
            message:
              "A verification code was recently sent to this email. Please check your inbox or wait a moment.",
          };
        }
      }

      return {
        success: false,
        code: "USER_EXISTS",
        message:
          "An account with this email already exists. Try signing in, resetting your password, or clicking Continue with Google.",
        fieldErrors: { email: "An account with this email already exists." },
      };
    }
    if (errorName === "InvalidPasswordException") {
      return {
        success: false,
        message:
          "Password does not meet security requirements (8+ chars, uppercase, lowercase, number, symbol).",
        fieldErrors: { password: "Password does not meet security requirements." },
      };
    }
    if (errorName === "LimitExceededException" || errorName === "TooManyRequestsException") {
      return {
        success: false,
        message: "Too many sign-up attempts. Please wait a few minutes and try again.",
      };
    }
    console.error("Cognito SignUp failed:", errorName, error?.message || error);
    return {
      success: false,
      message: "Unable to create your account right now. Please try again.",
    };
  }
};

// Confirms a new Cognito user's 6-digit email verification OTP.
export const confirmSignUpWithCognito = async function (email, code) {
  const schema = z.object({
    email: z.string().trim().email("Please enter a valid email address."),
    code: z
      .string()
      .trim()
      .regex(/^\d{6}$/, "Enter the 6-digit verification code from your email."),
  });

  const parsed = schema.safeParse({ email: String(email ?? ""), code: String(code ?? "") });
  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message || "Invalid verification code.",
    };
  }

  if (!isCognitoConfigured()) {
    return {
      success: false,
      message: "Verification is temporarily unavailable. Please try again later.",
    };
  }

  try {
    await confirmCognitoSignUp(parsed.data.email.toLowerCase(), parsed.data.code);
    return {
      success: true,
      message: "Email verified successfully!",
    };
  } catch (error) {
    const errorName = error?.name || "";
    if (errorName === "CodeMismatchException") {
      return {
        success: false,
        message: "That verification code is incorrect. Please check your email and try again.",
      };
    }
    if (errorName === "ExpiredCodeException") {
      return {
        success: false,
        message: "That verification code has expired. Request a new code below.",
      };
    }
    if (errorName === "NotAuthorizedException" && String(error?.message || "").includes("CONFIRMED")) {
      return {
        success: true,
        message: "Your email is already verified. You can sign in now.",
      };
    }
    if (errorName === "LimitExceededException" || errorName === "TooManyRequestsException") {
      return {
        success: false,
        message: "Too many verification attempts. Please wait a few minutes and try again.",
      };
    }
    console.error("Cognito ConfirmSignUp failed:", errorName, error?.message || error);
    return {
      success: false,
      message: "Unable to verify your code right now. Please try again.",
    };
  }
};

// Resends the 6-digit Cognito email verification code for unconfirmed sign-ups.
export const resendSignUpCodeWithCognito = async function (email) {
  const parsed = z
    .string()
    .trim()
    .email("Please enter a valid email address.")
    .safeParse(String(email ?? ""));
  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message || "Invalid email address.",
    };
  }

  if (!isCognitoConfigured()) {
    return {
      success: false,
      message: "Unable to resend verification code right now.",
    };
  }

  try {
    await resendCognitoConfirmationCode(parsed.data.toLowerCase());
    return {
      success: true,
      message: "A fresh 6-digit verification code has been sent to your email.",
    };
  } catch (error) {
    const errorName = error?.name || "";
    if (errorName === "LimitExceededException" || errorName === "TooManyRequestsException") {
      return {
        success: false,
        message: "Please wait a moment before requesting another code.",
      };
    }
    if (errorName === "InvalidParameterException") {
      return {
        success: false,
        message: "This account is already verified. Try signing in.",
      };
    }
    console.error("Cognito ResendConfirmationCode failed:", errorName, error?.message || error);
    return {
      success: false,
      message: "Unable to resend verification code right now. Please try again.",
    };
  }
};

// Validates registration input and creates a User record using the current schema fields before sending verification emails.
export const createUser = async function (formData) {
  const getFormDataValue = function (input) {
    const value = formData.get(input);
    return value;
  };

  const dataFromForm = {
    fullName: getFormDataValue("fullName"),
    email: getFormDataValue("email"),
    password: getFormDataValue("password"),
  };

  const createUserSchemaZOD = z.object({
    fullName: z
      .string()
      .min(2, "FullName must be at least two(2) characters 😕."),
    email: z.string().email("Email is required 😕."),
    password: z
      .string()
      .min(8, "Password must have at least 8 characters 😕.")
      .regex(/[A-Z]/, "Password must include an uppercase letter 😕.")
      .regex(/[a-z]/, "Password must include a lowercase letter 😕.")
      .regex(/[0-9]/, "Password must include a number 😕.")
      .regex(/[^A-Za-z0-9]/, "Password must include a special character 😕."),
  });
  const validationResult = createUserSchemaZOD.safeParse(dataFromForm);
  if (!validationResult.success) {
    return {
      success: false,
      message: validationResult.error.issues[0].message,
    };
  }

  const hashedPassword = await bcrypt.hash(dataFromForm.password, 10);

  const emailExist = await prisma.user.findUnique({
    where: { email: dataFromForm.email },
  });

  if (emailExist) {
    return {
      success: false,
      message: `Email ${dataFromForm.email} already exist. Try signing in 😕.`,
    };
  }

  try {
    await prisma.user.create({
    data: {
      name: dataFromForm.fullName,
      email: dataFromForm.email,
      password: hashedPassword,
    },
  });
  } catch (createError) {
    if (createError?.code === "P2002") {
      return { success: false, message: `Email ${dataFromForm.email} already exists. Try signing in 😕.` };
    }
    throw createError;
  }

  const token = await generateVerificationToken(dataFromForm.email);
  const expirationTime = addMinutes(new Date(), 10);
  await prisma.user.update({
    where: { email: dataFromForm.email },
    data: { verificationTokenExpires: expirationTime.toISOString() },
  });
  const { error: welcomeErrorEmail } = await WelcomeEmail(
    dataFromForm.email,
    dataFromForm.fullName,
  );
  const { error: verifyEmailError } = await VerifyEmail(
    dataFromForm.email,
    dataFromForm.fullName,
    token,
  );

  if (welcomeErrorEmail && verifyEmailError) {
    return {
      success: false,
      message: "Could not send account emails. Please request a new verification link.",
    };
  }
  if (!welcomeErrorEmail && !verifyEmailError) {
    return {
      success: true,
      message: `Check your emails.`,
      welcomeMsg: "Welcome to KickFlow 🎉. Thanks for signing up!",
    };
  }
};

//validate user info before signing in
export const signInFormValidation = async function (formData) {
  const getFormDataValue = function (input) {
    const value = formData.get(input);
    return value;
  };

  const dataFromForm = {
    email: getFormDataValue("email"),
    password: getFormDataValue("password"),
  };

  const createUserSchemaZOD = z.object({
    email: z.string().email("Email is required 😕."),
    password: z
      .string()
      .min(8, "Password must have at least 8 characters 😕.")
      .regex(/[A-Z]/, "Password must include an uppercase letter 😕.")
      .regex(/[a-z]/, "Password must include a lowercase letter 😕.")
      .regex(/[0-9]/, "Password must include a number 😕.")
      .regex(/[^A-Za-z0-9]/, "Password must include a special character 😕."),
  });
  const validationResult = createUserSchemaZOD.safeParse(dataFromForm);
  if (!validationResult.success) {
    return {
      success: false,
      message: validationResult.error.issues[0].message,
    };
  }
  if (validationResult.success) {
    return {
      success: true,
    };
  }
};

// Initiates Cognito password recovery (ForgotPasswordCommand) for the normalized email address.
export const forgotPasswordFormValidation = async function (
  formData,
  remainingSec = 0,
) {
  if (Number(remainingSec) > 0) {
    return {
      success: false,
      message: "Please wait for the resend timer to finish.",
    };
  }

  const rawEmail = String(formData.get("email") ?? "").trim().toLowerCase();
  const emailSchema = z.object({
    email: z.string().email("Please enter a valid email address."),
  });
  const validationResult = emailSchema.safeParse({ email: rawEmail });
  if (!validationResult.success) {
    return {
      success: false,
      message: validationResult.error.issues[0].message,
    };
  }

  if (!isCognitoConfigured()) {
    return {
      success: false,
      message: "Password recovery is temporarily unavailable. Please try again later.",
    };
  }

  try {
    await initiateCognitoForgotPassword(rawEmail);
    return {
      success: true,
      email: rawEmail,
      message:
        "If an account exists for this email, we've sent a 6-digit password reset code.",
    };
  } catch (error) {
    const errorName = error?.name || "";
    if (errorName === "UserNotFoundException") {
      // Never disclose whether an email exists in the directory.
      return {
        success: true,
        email: rawEmail,
        message:
          "If an account exists for this email, we've sent a 6-digit password reset code.",
      };
    }
    if (errorName === "LimitExceededException" || errorName === "TooManyRequestsException") {
      return {
        success: false,
        message: "Too many reset requests. Please wait a few minutes and try again.",
      };
    }
    if (errorName === "InvalidParameterException") {
      return {
        success: false,
        message:
          "Password reset is not available for this account. If you signed up with Google, please use Continue with Google.",
      };
    }
    console.error("Cognito ForgotPassword failed:", errorName, error?.message || error);
    return {
      success: false,
      message: "Unable to send password reset code right now. Please try again.",
    };
  }
};

export const sendNewEmailVerificationLink = async function (
  formData,
  remainingSec,
) {
  if (remainingSec > 0) {
    return {
      success: false,
      message: `Wait for timer to finish.`,
    };
  }
  const getFormDataValue = function (input) {
    const value = formData.get(input);
    return value;
  };

  const dataFromForm = {
    email: getFormDataValue("email"),
  };

  const createUserSchemaZOD = z.object({
    email: z.string().email("Email is required 😕."),
  });
  const validationResult = createUserSchemaZOD.safeParse(dataFromForm);
  if (!validationResult.success) {
    return {
      success: false,
      message: validationResult.error.issues[0].message,
    };
  }

  const userExist = await prisma.user.findUnique({
    where: { email: dataFromForm.email },
    select: { id: true, name: true, email: true },
  });
  if (!userExist) {
    return {
      success: false,
      message: `If an account exists for this email, we've sent a email verification link.`,
    };
  }

  if (userExist) {
    const token = generateForgotPasswordVerificationToken(dataFromForm.email);
    const expirationTime = addMinutes(new Date(), 10);

    await prisma.user.update({
      where: { email: dataFromForm.email },
      data: {
        verificationTokenExpires: expirationTime.toISOString(),
        verificationToken: token,
      },
    });
    const { error } = await VerifyEmail(userExist.email, userExist.name, token);

    if (!error) {
      return {
        success: true,
        message: `Email verification link successfully sent.`,
      };
    }
    if (error) {
      return {
        success: false,
        message: `${error.message}`,
      };
    }

    if (validationResult.success) {
      return {
        success: true,
      };
    }
  }
};

// Completes Cognito password recovery (ConfirmForgotPasswordCommand) with 6-digit OTP and strong password.
export const resetPasswordFormValidation = async function (formData) {
  const rawConfirm = formData.get("confirmPassword");
  const hasConfirmField = rawConfirm !== null;
  const dataFromForm = {
    email: String(formData.get("email") ?? "").trim().toLowerCase(),
    code: String(formData.get("code") ?? "").trim(),
    password: String(formData.get("newpassword") ?? ""),
    ...(hasConfirmField ? { confirmPassword: String(rawConfirm ?? "") } : {}),
  };

  const baseSchema = z.object({
    email: z.string().email("Please enter a valid email address."),
    code: z
      .string()
      .regex(/^\d{6}$/, "Enter the 6-digit verification code from your email."),
    password: z
      .string()
      .min(8, "Password must have at least 8 characters.")
      .regex(/[A-Z]/, "Password must include an uppercase letter.")
      .regex(/[a-z]/, "Password must include a lowercase letter.")
      .regex(/[0-9]/, "Password must include a number.")
      .regex(/[^A-Za-z0-9]/, "Password must include a special character."),
    ...(hasConfirmField
      ? { confirmPassword: z.string().min(1, "Please confirm your new password.") }
      : {}),
  });

  const resetSchema = hasConfirmField
    ? baseSchema.refine((data) => data.password === data.confirmPassword, {
        message: "Passwords do not match.",
        path: ["confirmPassword"],
      })
    : baseSchema;

  const validationResult = resetSchema.safeParse(dataFromForm);
  if (!validationResult.success) {
    const fieldErrors = {};
    for (const issue of validationResult.error.issues) {
      const key = String(issue.path[0] || "form");
      if (!fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return {
      success: false,
      message: validationResult.error.issues[0].message,
      fieldErrors,
    };
  }

  if (!isCognitoConfigured()) {
    return {
      success: false,
      message: "Password reset is temporarily unavailable. Please try again later.",
    };
  }

  try {
    await confirmCognitoForgotPassword(
      dataFromForm.email,
      dataFromForm.code,
      dataFromForm.password,
    );
    return {
      success: true,
      message: "Password successfully reset. You can now sign in.",
    };
  } catch (error) {
    const errorName = error?.name || "";
    if (errorName === "CodeMismatchException") {
      return {
        success: false,
        message: "The verification code is incorrect. Please check your email and try again.",
      };
    }
    if (errorName === "ExpiredCodeException") {
      return {
        success: false,
        message: "This verification code has expired. Please request a new code.",
      };
    }
    if (errorName === "InvalidPasswordException") {
      return {
        success: false,
        message:
          "Password does not meet security requirements (8+ chars with uppercase, lowercase, number, and symbol).",
      };
    }
    if (errorName === "LimitExceededException" || errorName === "TooManyRequestsException") {
      return {
        success: false,
        message: "Too many attempts. Please wait a few minutes before trying again.",
      };
    }
    if (errorName === "UserNotFoundException" || errorName === "InvalidParameterException") {
      return {
        success: false,
        message: "Unable to verify that email and code. Please request a new reset code.",
      };
    }
    console.error("Cognito ConfirmForgotPassword failed:", errorName, error?.message || error);
    return {
      success: false,
      message: "Unable to reset your password right now. Please try again.",
    };
  }
};

// Keeps the legacy empty bulk action name while rejecting its empty payload instead of issuing a meaningless database write.
export const createUsers = async function () {
  await requireAdmin();
  throw new Error("Bulk account creation requires explicit validated user records.");
};

// Blocks the legacy hard-coded account deletion action; no user ID may be inferred from a development email address.
export const deleteUser = async function () {
  await requireAdmin();
  throw new Error("Use an explicit account deletion workflow; the legacy hard-coded target is disabled.");
};

// Blocks the legacy delete-all action to protect user records and their related commerce history.
export const deleteUsers = async function () {
  await requireAdmin();
  throw new Error("Bulk user deletion is not supported by the current account workflow.");
};

// Creates a catalogue Product with only fields owned by Product; seller price, colorway, stock, and media belong to Listing relations.
export const createProduct = async function (formData) {
  await requireAdmin();
  const required = (field) => {
    const value = formData.get(field);
    if (typeof value !== "string" || !value.trim()) throw new Error(`${field} is required.`);
    return value.trim();
  };
  await prisma.product.create({ data: {
    name: required("name"), brand: required("brand"), category: required("category"),
    description: required("description"),
    ...(typeof formData.get("modelNumber") === "string" && formData.get("modelNumber").trim()
      ? { modelNumber: formData.get("modelNumber").trim() } : {}),
  } });
};

// Keeps the old bulk-create name but rejects an empty operation rather than creating invalid catalogue records.
export const createProducts = async function () {
  await requireAdmin();
  throw new Error("Bulk catalogue creation requires explicit validated product records.");
};

// Updates only catalogue fields on Product; listing prices, sale rules, stock, and media are stored on related models.
export const updateProduct = async function (formData, productID) {
  await requireAdmin();
  const id = Number(productID);
  if (!Number.isSafeInteger(id) || id <= 0) throw new Error("Product not found.");
  const required = (field) => {
    const value = formData.get(field);
    if (typeof value !== "string" || !value.trim()) throw new Error(`${field} is required.`);
    return value.trim();
  };
  await prisma.product.update({
    where: { id },
    data: {
      name: required("name"), brand: required("brand"), category: required("category"),
      description: required("description"),
      modelNumber: typeof formData.get("modelNumber") === "string" && formData.get("modelNumber").trim()
        ? formData.get("modelNumber").trim() : null,
    },
  });
};

// Keeps the old bulk-update name while requiring ADMIN authorization and refusing unspecified bulk updates.
export const updateProducts = async function () {
  await requireAdmin();
  throw new Error("Bulk catalogue updates require explicit validated product changes.");
};

// Deletes one catalogue product only for admins; Prisma relations prevent accidental removal while listings or purchases reference it.
export const deleteProduct = async function (productID) {
  await requireAdmin();
  const id = Number(productID);
  if (!Number.isSafeInteger(id) || id <= 0) throw new Error("Product not found.");
  await prisma.product.delete({ where: { id } });
};

// Blocks legacy delete-all behavior because products may be referenced by listings, reviews, orders, and wishlists.
export const deleteProducts = async function () {
  await requireAdmin();
  throw new Error("Bulk catalogue deletion is not supported while products may have commerce relationships.");
};

// Ensures the authenticated buyer has the single Cart record defined by the User-to-Cart unique relation.
export const createCart = async function () {
  const { userID } = await getCurrentUser();
  return prisma.cart.upsert({ where: { userID }, update: {}, create: { userID } });
};

// Adds one unit of an in-stock inventory option to the signed-in user's cart using the Inventory-based composite key.
export const createCartItems = async function (inventoryID) {
  const { userID } = await getCurrentUser();
  const id = Number(inventoryID);
  if (!Number.isSafeInteger(id) || id <= 0) throw new Error("Choose an available size and colorway. 😕");
  const inventory = await prisma.inventory.findFirst({
    where: { id, quantity: { gt: 0 }, listingColorway: { listing: { status: "ACTIVE", seller: { status: "ACTIVE" } } } },
    select: { id: true, quantity: true },
  });
  if (!inventory) throw new Error("This size is no longer available. 😕");
  const cart = await prisma.cart.upsert({ where: { userID }, update: {}, create: { userID } });
  const existing = await getCartItems(id, cart.id);
  if (existing?.quantity >= inventory.quantity) throw new Error("There is not enough stock available. 😕");
  return prisma.cartItems.upsert({
    where: { cartID_inventoryId: { cartID: cart.id, inventoryId: id } },
    update: { quantity: { increment: 1 } },
    create: { cartID: cart.id, inventoryId: id },
  });
};

// Decreases or removes only the authenticated user's cart row identified by inventoryId.
export const deleteCartItems = async function (formData) {
  const inventoryID = Number(formData.get("inventoryId"));
  const { userID } = await getCurrentUser();
  const cart = await getCart(userID);
  if (!cart) throw new Error("Cart not found. 😕");
  const cartItem = await getCartItems(inventoryID, cart.id);
  if (!cartItem) return;
  if (cartItem.quantity === 1) {
    await prisma.cartItems.delete({ where: { cartID_inventoryId: { cartID: cart.id, inventoryId: inventoryID } } });
  } else {
    await prisma.cartItems.update({
      where: { cartID_inventoryId: { cartID: cart.id, inventoryId: inventoryID } },
      data: { quantity: { decrement: 1 } },
    });
  }
};

// Accepts a selected inventoryId from the marketplace and delegates stock checks to createCartItems.
export const addToCart = async function (formData) {
  const inventoryID = Number(formData.get("inventoryId"));
  const { user, userID } = await getCurrentUser();
  if (user.role === "ADMIN") return;
  await createCartItems(inventoryID);
};

//Create Address
export const createAddress = async function (formData) {
  const { userID } = await getCurrentUser();

  const getFormDataValue = function (input) {
    const value = formData.get(input);
    if (typeof value !== "string" || value.trim() === "") {
      throw new Error(`Kindly fill in all the address fields. 😕`);
    }
    return value.trim();
  };

  const country = getFormDataValue("country");
  const city = getFormDataValue("city");
  const street = getFormDataValue("street");
  const postalCode = Number(getFormDataValue("postalCode"));

  if (!Number.isInteger(postalCode)) {
    throw new Error("postalCode must be a number 😕.");
  }

  const addressExist = await getDuplicateAddress(
    country,
    postalCode,
    city,
    street,
    userID,
  );

  if (addressExist) {
    throw new Error("Address already created 😕.");
  }

  const createdAddress = await prisma.address.create({
    data: { country, postalCode, city, street, userID },
  });
  return createdAddress;
};

// Creates the buyer Order, seller-specific SellerOrders, CouponRedemptions, and historical OrderItems in one transaction while reserving inventory.
export const createOrderItems = async function (requestedUserID, appliedCouponCodes = []) {
  const { userID } = await getCurrentUser();
  if (Number(requestedUserID) !== userID) throw new Error("You cannot create an order for another account.");
  const normalizedCoupons = [
    ...new Set((Array.isArray(appliedCouponCodes) ? appliedCouponCodes : []).map(normalizeCouponCode).filter(Boolean)),
  ];
  const existingPendingOrder = await prisma.order.findFirst({
    where: { userID, status: "PENDING", sellerOrders: { some: {} }, payments: { some: { status: "PENDING" } } },
    include: { sellerOrders: { include: { items: true } } },
    orderBy: { createdAt: "desc" },
  });
  if (existingPendingOrder && normalizedCoupons.length === 0) return existingPendingOrder;
  const draftOrder = await getOrder(userID);
  const address = draftOrder
    ? await getUserAddress(draftOrder.addressID)
    : await getFirstCreatedAddress(userID);
  if (!address || address.userID !== userID) throw new Error("Could not find your address. Try selecting manually or creating an address. 😕");
  const cartItems = await getAllCartitems(userID);
  if (!cartItems.length) throw new Error("Your cart is empty. 😕");

  return prisma.$transaction(async (tx) => {
    const groups = new Map();
    for (const item of cartItems) {
      const listing = item.listing;
      if (listing.status !== "ACTIVE" || listing.seller.status !== "ACTIVE") throw new Error("A listing in your cart is no longer available.");
      const price = item.unitPrice.cents;
      if (!Number.isSafeInteger(price) || price < 0) throw new Error("A listing has an invalid price.");
      const group = groups.get(listing.sellerId) ?? {
        sellerId: listing.sellerId,
        seller: listing.seller,
        items: [],
        subtotal: 0,
      };
      group.items.push({
        item,
        price,
        listingId: item.listingId,
        inventoryId: item.inventoryId,
        lineTotalCents: price * item.quantity,
      });
      group.subtotal += price * item.quantity;
      groups.set(listing.sellerId, group);
    }

    // Revalidate all seller-specific coupons server-side inside the transaction before creating orders.
    const now = new Date();
    const couponsBySeller = new Map();
    for (const code of normalizedCoupons) {
      const validation = await validateCouponForSellerItems({
        rawCode: code,
        sellerGroupsById: groups,
        userID,
        now,
        tx,
      });
      if (!validation.ok) {
        throw new Error(validation.error);
      }
      couponsBySeller.set(validation.coupon.sellerId, validation.coupon);
    }

    const subtotalCents = [...groups.values()].reduce((sum, group) => sum + group.subtotal, 0);
    const totalCouponDiscountCents = [...couponsBySeller.values()].reduce(
      (sum, coupon) => sum + coupon.discountCents,
      0,
    );
    const finalOrderTotalCents = Math.max(0, subtotalCents - totalCouponDiscountCents);

    const order = draftOrder
      ? await tx.order.update({
          where: { id: draftOrder.id },
          data: {
            addressID: address.id,
            subtotal: subtotalCents / 100,
            discountTotal: totalCouponDiscountCents / 100,
            totalPrice: finalOrderTotalCents / 100,
          },
        })
      : await tx.order.create({
          data: {
            userID,
            addressID: address.id,
            subtotal: subtotalCents / 100,
            discountTotal: totalCouponDiscountCents / 100,
            totalPrice: finalOrderTotalCents / 100,
          },
        });

    for (const [sellerId, group] of groups) {
      const activeSubscription = await tx.sellerSubscription.findFirst({
        where: { sellerId, status: "ACTIVE", startsAt: { lte: now }, OR: [{ endsAt: null }, { endsAt: { gt: now } }] },
        include: { plan: { select: { commissionRate: true } } },
        orderBy: { startsAt: "desc" },
      });
      const sellerCoupon = couponsBySeller.get(sellerId) ?? null;
      const sellerCouponDiscountCents = sellerCoupon ? sellerCoupon.discountCents : 0;
      const sellerPayableCents = Math.max(0, group.subtotal - sellerCouponDiscountCents);
      const commissionRate = activeSubscription ? Number(activeSubscription.plan.commissionRate) : 0;
      const commissionCents = Math.round((sellerPayableCents * commissionRate) / 100);
      const sellerNetCents = Math.max(0, sellerPayableCents - commissionCents);

      const sellerOrder = await tx.sellerOrder.create({
        data: {
          orderId: order.id,
          sellerId,
          subtotal: group.subtotal / 100,
          couponDiscount: sellerCouponDiscountCents / 100,
          totalPrice: sellerPayableCents / 100,
          commissionRate,
          commissionAmount: commissionCents / 100,
          sellerNetAmount: sellerNetCents / 100,
          sellerPolicySnapshot: group.seller.sellingPolicy,
        },
      });

      if (sellerCoupon) {
        await tx.couponRedemption.create({
          data: {
            couponId: sellerCoupon.id,
            userId: userID,
            sellerOrderId: sellerOrder.id,
            discountAmount: sellerCouponDiscountCents / 100,
          },
        });
      }

      const eligibleListingSet = new Set(sellerCoupon?.eligibleListingIds ?? []);
      const eligibleLines = sellerCoupon
        ? group.items.filter((entry) => eligibleListingSet.has(entry.listingId))
        : [];
      const couponAllocations = allocateSellerCouponDiscountToItems(
        eligibleLines,
        sellerCouponDiscountCents,
      );

      const affectedListingIds = new Set();
      for (const { item, price } of group.items) {
        const changed = await tx.inventory.updateMany({
          where: { id: item.inventoryId, quantity: { gte: item.quantity } },
          data: { quantity: { decrement: item.quantity } },
        });
        if (changed.count !== 1) throw new Error("One or more cart items are no longer in stock.");
        affectedListingIds.add(item.listingId);
        const colorway = item.colorway;
        const itemCouponDiscountCents = couponAllocations.get(item.inventoryId) ?? 0;
        const finalLineTotalCents = Math.max(0, price * item.quantity - itemCouponDiscountCents);
        const finalUnitPriceCents = Math.round(finalLineTotalCents / item.quantity);

        await tx.orderItems.create({
          data: {
            sellerOrderId: sellerOrder.id,
            listingId: item.listingId,
            inventoryId: item.inventoryId,
            productName: item.product.name,
            productBrand: item.product.brand,
            sellerStoreName: group.seller.storeName,
            colorwayName: colorway.name,
            size: item.inventory.size,
            quantity: item.quantity,
            originalUnitPrice: item.unitPrice.originalCents / 100,
            originalLineTotal: (item.unitPrice.originalCents * item.quantity) / 100,
            couponDiscount: itemCouponDiscountCents / 100,
            finalUnitPrice: finalUnitPriceCents / 100,
            finalLineTotal: finalLineTotalCents / 100,
          },
        });
      }
      for (const listingId of affectedListingIds) {
        await syncListingStockStatus(tx, listingId);
      }
    }
    return tx.order.findUnique({ where: { id: order.id }, include: { sellerOrders: { include: { items: true } } } });
  }, { isolationLevel: "Serializable" });
};

// Refuses direct order item deletion because order items are historical purchase snapshots used by returns and disputes.
export const deleteOrderItem = async function (formData) {
  void formData;
  await getCurrentUser();
  throw new Error("Purchased order items cannot be deleted; use the return or cancellation workflow.");
};

// Blocks the legacy delete-all order item action because it would erase buyer, seller, and financial history.
export const deleteOrderItems = async function () {
  await requireAdmin();
  throw new Error("Bulk order item deletion is not supported.");
};

// Starts Stripe checkout only after authoritative cart prices, seller coupons, and seller orders are created from database records.
export const checkout = async function (appliedCouponCodes = []) {
  const { userID } = await getCurrentUser();
  const order = await createOrderItems(userID, appliedCouponCodes);
  const items = order.sellerOrders.flatMap((sellerOrder) => sellerOrder.items);
  const checkoutSession = await createCheckoutSession(order.id, userID, items);
  // Persist the provider session and seller allocations as pending until Stripe confirms payment.
  await prisma.$transaction(async (tx) => {
    const existingPayment = await tx.payment.findUnique({ where: { providerPaymentId: checkoutSession.id } });
    if (!existingPayment) {
      const payment = await tx.payment.create({
        data: {
          orderId: order.id, provider: "stripe", providerPaymentId: checkoutSession.id,
          amount: order.totalPrice, currency: "ZAR",
        },
      });
      await tx.paymentAllocation.createMany({
        data: order.sellerOrders.map((sellerOrder) => ({
          paymentId: payment.id, sellerOrderId: sellerOrder.id, allocatedAmount: sellerOrder.totalPrice,
        })),
      });
    }
  });
  redirect(checkoutSession?.url);
};

// Returns the authenticated user's latest server-calculated cart snapshot without a full page reload.
export const getCartSnapshotAction = async function (appliedCouponCodes = []) {
  const { userID } = await getCurrentUser();
  return buildCartSnapshot(userID, appliedCouponCodes);
};

// Updates an authenticated buyer's cart item quantity with strict server-side stock checks and returns the refreshed snapshot.
export const updateCartItemQuantity = async function (
  inventoryID,
  nextQuantity,
  appliedCouponCodes = [],
) {
  const { userID } = await getCurrentUser();
  const invId = Number(inventoryID);
  const qty = Number(nextQuantity);

  if (!Number.isSafeInteger(invId) || invId <= 0) {
    return { ok: false, error: "Invalid cart item." };
  }
  if (!Number.isSafeInteger(qty) || qty < 0) {
    return { ok: false, error: "Quantity must be a positive whole number." };
  }

  const cart = await getCart(userID);
  if (!cart) {
    return { ok: false, error: "Cart not found." };
  }

  const existingItem = await getCartItems(invId, cart.id);
  if (!existingItem) {
    const snapshot = await buildCartSnapshot(userID, appliedCouponCodes);
    return { ok: false, error: "Item is no longer in your cart.", snapshot };
  }

  if (qty === 0) {
    await prisma.cartItems.delete({
      where: { cartID_inventoryId: { cartID: cart.id, inventoryId: invId } },
    });
    const snapshot = await buildCartSnapshot(userID, appliedCouponCodes);
    return { ok: true, removed: true, snapshot };
  }

  const inventory = await prisma.inventory.findFirst({
    where: {
      id: invId,
      listingColorway: { listing: { status: "ACTIVE", seller: { status: "ACTIVE" } } },
    },
    select: { id: true, quantity: true },
  });

  if (!inventory || inventory.quantity <= 0) {
    const snapshot = await buildCartSnapshot(userID, appliedCouponCodes);
    return {
      ok: false,
      error: "This sneaker size is currently out of stock.",
      snapshot,
    };
  }

  if (qty > inventory.quantity) {
    const snapshot = await buildCartSnapshot(userID, appliedCouponCodes);
    return {
      ok: false,
      error: `Only ${inventory.quantity} ${inventory.quantity === 1 ? "pair" : "pairs"} available in this size.`,
      snapshot,
    };
  }

  await prisma.cartItems.update({
    where: { cartID_inventoryId: { cartID: cart.id, inventoryId: invId } },
    data: { quantity: qty },
  });

  const snapshot = await buildCartSnapshot(userID, appliedCouponCodes);
  return { ok: true, snapshot };
};

// Removes a single CartItems record belonging to the authenticated buyer without affecting Inventory, Listing, or Product rows.
export const removeCartItem = async function (inventoryID, appliedCouponCodes = []) {
  const { userID } = await getCurrentUser();
  const invId = Number(inventoryID);
  if (!Number.isSafeInteger(invId) || invId <= 0) {
    return { ok: false, error: "Invalid cart item." };
  }

  const cart = await getCart(userID);
  if (!cart) {
    return { ok: false, error: "Cart not found." };
  }

  await prisma.cartItems.deleteMany({
    where: { cartID: cart.id, inventoryId: invId },
  });

  const snapshot = await buildCartSnapshot(userID, appliedCouponCodes);
  return { ok: true, snapshot };
};

// Validates a seller-specific promotional code with Zod + DB rules and returns an updated cart snapshot.
export const applyCartCoupon = async function (rawCode, currentCouponCodes = []) {
  const { userID } = await getCurrentUser();
  const parsed = promoCodeSchema.safeParse({ code: String(rawCode ?? "") });
  if (!parsed.success) {
    const fieldErrors = extractZodFieldErrors(parsed.error);
    return {
      ok: false,
      error: fieldErrors.code || "Enter a valid promotional code.",
      fieldErrors,
    };
  }

  const normalized = normalizeCouponCode(parsed.data.code);
  const currentSnapshot = await buildCartSnapshot(userID, currentCouponCodes);
  if (!currentSnapshot || currentSnapshot.distinctItemCount === 0) {
    return { ok: false, error: "Add sneakers to your cart before applying a promo code." };
  }

  const sellerGroupsById = new Map(
    currentSnapshot.sellerGroups.map((group) => [group.sellerId, group]),
  );

  const validation = await validateCouponForSellerItems({
    rawCode: normalized,
    sellerGroupsById,
    userID,
  });

  if (!validation.ok) {
    return {
      ok: false,
      error: validation.error,
      fieldErrors: { code: validation.error },
      snapshot: currentSnapshot,
    };
  }

  // Replace any previously applied coupon belonging to the same seller; preserve coupons for other sellers.
  const retainedCodes = currentSnapshot.appliedCoupons
    .filter((coupon) => coupon.sellerId !== validation.coupon.sellerId)
    .map((coupon) => coupon.code);
  const nextCodes = [...retainedCodes, validation.coupon.code];

  const updatedSnapshot = await buildCartSnapshot(userID, nextCodes);
  return {
    ok: true,
    appliedCoupon: validation.coupon,
    snapshot: updatedSnapshot,
  };
};

// Removes an applied coupon code and recalculates the authoritative cart snapshot.
export const removeCartCoupon = async function (codeToRemove, currentCouponCodes = []) {
  const { userID } = await getCurrentUser();
  const target = normalizeCouponCode(codeToRemove);
  const nextCodes = (Array.isArray(currentCouponCodes) ? currentCouponCodes : [])
    .map(normalizeCouponCode)
    .filter((code) => code && code !== target);

  const snapshot = await buildCartSnapshot(userID, nextCodes);
  return { ok: true, snapshot };
};

// Persists the authenticated buyer's selected delivery address on their pending draft and returns the refreshed cart snapshot.
export const selectCartAddress = async function (addressId, appliedCouponCodes = []) {
  const { userID } = await getCurrentUser();
  const id = Number(addressId);
  if (!Number.isSafeInteger(id) || id <= 0) {
    return { ok: false, error: "Please select a valid delivery address." };
  }

  const selectedAddress = await getUserAddress(id);
  if (!selectedAddress || selectedAddress.userID !== userID) {
    return { ok: false, error: "Selected address not found." };
  }

  const draftOrder = await getOrder(userID);
  if (draftOrder) {
    await prisma.order.update({
      where: { id: draftOrder.id },
      data: { addressID: selectedAddress.id },
    });
  } else {
    await prisma.order.create({
      data: { userID, addressID: selectedAddress.id },
    });
  }

  const snapshot = await buildCartSnapshot(userID, appliedCouponCodes);
  return { ok: true, snapshot };
};

// Validates with Zod and creates a new delivery address (with country + province) for the authenticated buyer.
export const createCartAddress = async function (addressInput, appliedCouponCodes = []) {
  const { userID } = await getCurrentUser();
  const parsed = cartAddressSchema.safeParse({
    street: String(addressInput?.street ?? ""),
    city: String(addressInput?.city ?? ""),
    postalCode: String(addressInput?.postalCode ?? ""),
    country: String(addressInput?.country ?? ""),
    province: String(addressInput?.province ?? ""),
  });

  if (!parsed.success) {
    const fieldErrors = extractZodFieldErrors(parsed.error);
    const firstError =
      Object.values(fieldErrors)[0] ||
      "Please check your delivery address fields and try again.";
    return { ok: false, error: firstError, fieldErrors };
  }

  const { street, city, country, province } = parsed.data;
  const postalCode = Number(parsed.data.postalCode);
  if (!Number.isSafeInteger(postalCode) || postalCode <= 0) {
    return {
      ok: false,
      error: "Enter a valid numeric postal code.",
      fieldErrors: { postalCode: "Enter a valid numeric postal code." },
    };
  }

  // Persist province alongside city cleanly without altering the existing Prisma Address table schema.
  const cityWithProvince = city.toLowerCase().includes(province.toLowerCase())
    ? city
    : `${city}, ${province}`;

  const duplicate = await getDuplicateAddress(
    country,
    postalCode,
    cityWithProvince,
    street,
    userID,
  );
  const address =
    duplicate ??
    (await prisma.address.create({
      data: { street, city: cityWithProvince, postalCode, country, userID },
    }));

  const draftOrder = await getOrder(userID);
  if (draftOrder) {
    await prisma.order.update({
      where: { id: draftOrder.id },
      data: { addressID: address.id },
    });
  } else {
    await prisma.order.create({
      data: { userID, addressID: address.id },
    });
  }

  const snapshot = await buildCartSnapshot(userID, appliedCouponCodes);
  return { ok: true, addressId: address.id, snapshot };
};

// Revalidates cart inventory, listing status, live prices, coupons, and address before initiating Stripe checkout.
export const startCartCheckout = async function (appliedCouponCodes = [], expectedTotalCents = null) {
  const { userID } = await getCurrentUser();
  const snapshot = await buildCartSnapshot(userID, appliedCouponCodes);

  if (!snapshot || snapshot.distinctItemCount === 0) {
    return { ok: false, error: "Your cart is empty.", snapshot };
  }
  if (snapshot.stockIssues.length > 0) {
    return {
      ok: false,
      error: snapshot.stockIssues[0].message,
      snapshot,
    };
  }
  if (!snapshot.selectedAddressId) {
    return {
      ok: false,
      error: "Add or select a delivery address before proceeding to checkout.",
      needsAddress: true,
      snapshot,
    };
  }
  if (snapshot.couponErrors.length > 0) {
    return {
      ok: false,
      error: snapshot.couponErrors[0].message,
      snapshot,
    };
  }
  if (
    expectedTotalCents !== null &&
    Number.isSafeInteger(Number(expectedTotalCents)) &&
    Number(expectedTotalCents) !== snapshot.pricing.estimatedTotalCents
  ) {
    return {
      ok: false,
      priceChanged: true,
      error: "One or more prices or discounts updated. Please review your refreshed total and try again.",
      snapshot,
    };
  }

  const validCouponCodes = snapshot.appliedCoupons.map((coupon) => coupon.code);
  const order = await createOrderItems(userID, validCouponCodes);
  const items = order.sellerOrders.flatMap((sellerOrder) => sellerOrder.items);
  const checkoutSession = await createCheckoutSession(order.id, userID, items);

  await prisma.$transaction(async (tx) => {
    const existingPayment = await tx.payment.findUnique({
      where: { providerPaymentId: checkoutSession.id },
    });
    if (!existingPayment) {
      const payment = await tx.payment.create({
        data: {
          orderId: order.id,
          provider: "stripe",
          providerPaymentId: checkoutSession.id,
          amount: order.totalPrice,
          currency: "ZAR",
        },
      });
      await tx.paymentAllocation.createMany({
        data: order.sellerOrders.map((sellerOrder) => ({
          paymentId: payment.id,
          sellerOrderId: sellerOrder.id,
          allocatedAmount: sellerOrder.totalPrice,
        })),
      });
    }
  });

  if (!checkoutSession?.url) {
    return { ok: false, error: "Unable to create checkout session. Please try again.", snapshot };
  }

  return { ok: true, checkoutUrl: checkoutSession.url };
};

// Saves an address owned by the current buyer on their pending checkout draft, creating the draft when needed.
export const selectAddress = async function (formData) {
  const { userID } = await getCurrentUser();

  const getFormDataValue = function (input) {
    const value = formData.get(input);
    if (typeof value !== "string" || value.trim() === "") {
      throw new Error(`${input} is required 😕.`);
    }
    return value.trim();
  };

  const preferedAddress = getFormDataValue("preferedAddress");

  if (!preferedAddress || !Number.isInteger(Number(preferedAddress))) {
    throw new Error("Please select a delivery address. 😕");
  }

  const selectedAddress = await getUserAddress(preferedAddress);

  if (!selectedAddress || selectedAddress.userID !== userID) {
    throw new Error("Selected address not found. 😕");
  }

  // Address selection is persisted on the pending checkout draft; Order.userID is not unique in the multi-order schema.
  const draftOrder = await getOrder(userID);
  if (draftOrder) {
    await prisma.order.update({ where: { id: draftOrder.id }, data: { addressID: selectedAddress.id } });
  } else {
    await prisma.order.create({ data: { userID, addressID: selectedAddress.id } });
  }
};

// Toggles the authenticated user's Product-based wishlist row while preserving the catalogue product identity behind listing cards.
export const BookmarkSneaker = async function (sneakerID) {
  const { userID } = await getCurrentUser();
  const productID = Number(sneakerID);
  if (!Number.isSafeInteger(productID) || productID <= 0) throw new Error("Sneaker not found.");
  const existing = await prisma.wishlistItem.findUnique({
    where: { userId_productId: { userId: userID, productId: productID } },
    select: { id: true },
  });
  if (existing) {
    await prisma.wishlistItem.delete({ where: { id: existing.id } });
    return false;
  }
  await prisma.wishlistItem.create({ data: { userId: userID, productId: productID } });
  return true;
};

// Marks a return request COMPLETED in a serializable transaction and increments inventory stock back to the seller's listing.
export const completeReturnRequest = async function (returnRequestId) {
  const { user, userID } = await getCurrentUser();
  const id = Number(returnRequestId);
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new Error("Invalid return request ID.");
  }

  return prisma.$transaction(async (tx) => {
    const returnRequest = await tx.returnRequest.findUnique({
      where: { id },
      include: {
        orderItem: {
          include: {
            sellerOrder: { include: { seller: { select: { id: true, userId: true } } } },
          },
        },
      },
    });
    if (!returnRequest) throw new Error("Return request not found.");

    const isSellerOwner = returnRequest.orderItem.sellerOrder.seller.userId === userID;
    if (user.role !== "ADMIN" && !isSellerOwner) {
      throw new Error("Only the listing seller or an administrator can complete this return.");
    }

    const updated = await tx.returnRequest.updateMany({
      where: { id, status: { notIn: ["COMPLETED", "REJECTED"] } },
      data: { status: "COMPLETED", completedAt: new Date() },
    });
    if (updated.count !== 1) {
      throw new Error("This return request has already been completed or rejected.");
    }

    const inventory = await tx.inventory.update({
      where: { id: returnRequest.orderItem.inventoryId },
      data: { quantity: { increment: returnRequest.quantity } },
    });
    const listing = await syncListingStockStatus(tx, returnRequest.orderItem.listingId);

    return {
      returnRequestId: id,
      inventoryId: inventory.id,
      newQuantity: inventory.quantity,
      listingStatus: listing?.status ?? null,
    };
  }, { isolationLevel: "Serializable" });
};

// Allows the authenticated seller (or admin) to restock units on an existing size or add new UK size stock to a listing colorway.
export const restockListingInventory = async function (formData) {
  const { user, userID } = await getCurrentUser();
  const inventoryId = Number(formData.get("inventoryId"));
  const listingColorwayId = Number(formData.get("listingColorwayId"));
  const size = Number(formData.get("size"));
  const quantityDelta = Number(formData.get("quantityDelta") ?? formData.get("quantity"));

  if (!Number.isInteger(quantityDelta) || quantityDelta <= 0) {
    throw new Error("Restock quantity must be a positive whole number.");
  }

  return prisma.$transaction(async (tx) => {
    let targetListingId = null;
    let updatedInventory = null;

    if (Number.isSafeInteger(inventoryId) && inventoryId > 0) {
      const existing = await tx.inventory.findUnique({
        where: { id: inventoryId },
        include: {
          listingColorway: {
            include: { listing: { include: { seller: { select: { userId: true } } } } },
          },
        },
      });
      if (!existing) throw new Error("Inventory record not found.");
      const isOwner = existing.listingColorway.listing.seller.userId === userID;
      if (user.role !== "ADMIN" && !isOwner) {
        throw new Error("You do not have permission to restock this listing.");
      }
      targetListingId = existing.listingColorway.listingId;
      updatedInventory = await tx.inventory.update({
        where: { id: inventoryId },
        data: { quantity: { increment: quantityDelta } },
      });
    } else if (Number.isSafeInteger(listingColorwayId) && listingColorwayId > 0 && Number.isFinite(size) && size > 0) {
      const lc = await tx.listingColorway.findUnique({
        where: { id: listingColorwayId },
        include: { listing: { include: { seller: { select: { userId: true } } } } },
      });
      if (!lc) throw new Error("Listing colorway not found.");
      const isOwner = lc.listing.seller.userId === userID;
      if (user.role !== "ADMIN" && !isOwner) {
        throw new Error("You do not have permission to restock this listing.");
      }
      targetListingId = lc.listingId;
      updatedInventory = await tx.inventory.upsert({
        where: { listingColorwayId_size: { listingColorwayId, size } },
        update: { quantity: { increment: quantityDelta } },
        create: { listingColorwayId, size, quantity: quantityDelta },
      });
    } else {
      throw new Error("Provide either an inventoryId or a valid listingColorwayId and UK size.");
    }

    const listing = await syncListingStockStatus(tx, targetListingId);
    return {
      inventoryId: updatedInventory.id,
      size: Number(updatedInventory.size),
      newQuantity: updatedInventory.quantity,
      listingStatus: listing?.status ?? null,
    };
  }, { isolationLevel: "Serializable" });
};

// Enforces a hard maximum of 4 extra photos (ListingAdditionalImage) per listing during seller uploads.
export const uploadListingExtraPhotos = async function (formData) {
  const { user, userID } = await getCurrentUser();
  const listingId = Number(formData.get("listingId"));
  if (!Number.isSafeInteger(listingId) || listingId <= 0) {
    throw new Error("A valid listingId is required.");
  }

  const rawUrls = formData.getAll("urls").map((value) => String(value ?? "").trim()).filter(Boolean);
  const rawAlts = formData.getAll("altTexts").map((value) => String(value ?? "").trim());
  if (rawUrls.length === 0) {
    throw new Error("Please provide at least one extra photo URL.");
  }
  if (rawUrls.length > MAX_EXTRA_PHOTOS) {
    throw new Error(`A seller can upload a maximum of ${MAX_EXTRA_PHOTOS} extra photos per listing.`);
  }
  if (rawUrls.some((url) => !isValidMediaUrl(url))) {
    throw new Error("All extra photo URLs must be valid image URLs.");
  }

  return prisma.$transaction(async (tx) => {
    const listing = await tx.listing.findUnique({
      where: { id: listingId },
      include: {
        seller: { select: { userId: true } },
        additionalImages: { orderBy: { sortOrder: "asc" } },
      },
    });
    if (!listing) throw new Error("Listing not found.");
    if (user.role !== "ADMIN" && listing.seller.userId !== userID) {
      throw new Error("You do not have permission to upload photos for this listing.");
    }

    const existingCount = listing.additionalImages.length;
    if (existingCount + rawUrls.length > MAX_EXTRA_PHOTOS) {
      const remaining = Math.max(0, MAX_EXTRA_PHOTOS - existingCount);
      throw new Error(
        `Maximum of ${MAX_EXTRA_PHOTOS} extra photos allowed per listing (${remaining} slot${remaining === 1 ? "" : "s"} remaining).`,
      );
    }

    const created = [];
    for (let index = 0; index < rawUrls.length; index += 1) {
      const sortOrder = existingCount + index;
      const row = await tx.listingAdditionalImage.create({
        data: {
          listingId,
          storageKey: `kickflow/listings/${listingId}/extra/${Date.now()}-${crypto.randomUUID()}`,
          url: rawUrls[index],
          altText: rawAlts[index] || null,
          sortOrder,
        },
      });
      created.push({ id: row.id, url: row.url, altText: row.altText, sortOrder: row.sortOrder });
    }
    return { listingId, photos: created };
  }, { isolationLevel: "Serializable" });
};

// Loads the signed-in buyer's persisted chat thread with a specific listing's seller.
export const getListingChatMessages = async function (listingId) {
  const session = await getSafeServerSession();
  const userID = Number(session?.user?.id);
  const id = Number(listingId);

  if (!Number.isInteger(userID)) {
    return { authenticated: false, messages: [] };
  }
  if (!Number.isSafeInteger(id) || id <= 0) {
    return { authenticated: true, messages: [] };
  }

  const messages = await prisma.sellerMessage.findMany({
    where: { listingId: id, buyerId: userID },
    orderBy: { createdAt: "asc" },
    include: {
      sender: { select: { id: true, name: true } },
    },
  });

  return {
    authenticated: true,
    currentUserId: userID,
    messages: messages.map((msg) => ({
      id: msg.id,
      body: msg.body,
      senderId: msg.senderId,
      senderName: msg.sender?.name ?? "User",
      isCurrentUser: msg.senderId === userID,
      createdAt: msg.createdAt.toISOString(),
    })),
  };
};

// Sends a real buyer message to a specific listing's seller, persisted in SellerMessage with a seller notification.
export const sendSellerMessage = async function (formData) {
  const { user, userID } = await getCurrentUser();
  const listingId = Number(formData.get("listingId"));
  const body = String(formData.get("message") ?? "").trim();

  if (!Number.isSafeInteger(listingId) || listingId <= 0) {
    throw new Error("A valid listing is required to message the seller.");
  }
  if (!body) {
    throw new Error("Please enter a message before sending.");
  }
  if (body.length > 2000) {
    throw new Error("Messages must be 2000 characters or fewer.");
  }

  const listing = await prisma.listing.findFirst({
    where: { id: listingId, seller: { status: "ACTIVE" } },
    include: {
      product: { select: { name: true } },
      seller: { select: { id: true, userId: true, storeName: true } },
    },
  });
  if (!listing) {
    throw new Error("Listing not found or seller is unavailable.");
  }
  if (listing.seller.userId === userID) {
    throw new Error("You cannot start a buyer chat on your own listing.");
  }

  const saved = await prisma.$transaction(async (tx) => {
    const message = await tx.sellerMessage.create({
      data: {
        listingId: listing.id,
        sellerId: listing.seller.id,
        buyerId: userID,
        senderId: userID,
        body,
      },
    });

    await tx.notification.create({
      data: {
        userId: listing.seller.userId,
        type: "GENERAL",
        title: `New message from ${user.name} about ${listing.product.name}`,
        message: body.slice(0, 240),
        metadata: {
          listingId: listing.id,
          sellerId: listing.seller.id,
          buyerId: userID,
          messageId: message.id,
        },
      },
    });

    return message;
  });

  return {
    id: saved.id,
    body: saved.body,
    senderId: saved.senderId,
    senderName: user.name,
    isCurrentUser: true,
    createdAt: saved.createdAt.toISOString(),
  };
};
