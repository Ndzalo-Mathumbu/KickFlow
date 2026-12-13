import crypto from "node:crypto";
import * as client from "openid-client";
import { CognitoJwtVerifier } from "aws-jwt-verify";
import {
  CognitoIdentityProviderClient,
  ConfirmForgotPasswordCommand,
  ConfirmSignUpCommand,
  ForgotPasswordCommand,
  GlobalSignOutCommand,
  InitiateAuthCommand,
  ResendConfirmationCodeCommand,
  RespondToAuthChallengeCommand,
  SignUpCommand,
} from "@aws-sdk/client-cognito-identity-provider";
import { computeCognitoSrpSignature, createSrpSession } from "./cognito-srp.js";

export const COGNITO_TX_COOKIE = "kf_cognito_tx";
export const COGNITO_ACCESS_COOKIE = "kf_access_token";
export const COGNITO_REFRESH_COOKIE = "kf_refresh_token";

const TX_MAX_AGE_SECONDS = 60 * 10; // 10 minutes for OAuth round-trip
const DEFAULT_ACCESS_MAX_AGE_SECONDS = 60 * 60; // 1 hour fallback
const REFRESH_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days
const REFRESH_LEEWAY_SECONDS = 60; // refresh if expiring within 60s
const COOKIE_ENCRYPTION_VERSION = "v1";

const globalCache = globalThis;

function trimEnv(name) {
  const value = process.env[name];
  return typeof value === "string" ? value.trim() : "";
}

export function getCognitoConfig() {
  const userPoolId = trimEnv("COGNITO_USER_POOL_ID");
  const clientId = trimEnv("COGNITO_CLIENT_ID");
  const clientSecret = trimEnv("COGNITO_CLIENT_SECRET");
  const region =
    trimEnv("COGNITO_REGION") ||
    (userPoolId.includes("_") ? userPoolId.split("_")[0] : "") ||
    "eu-west-1";
  const issuer = (
    trimEnv("COGNITO_ISSUER") ||
    (userPoolId ? `https://cognito-idp.${region}.amazonaws.com/${userPoolId}` : "")
  ).replace(/\/$/, "");
  const domain = trimEnv("COGNITO_DOMAIN").replace(/\/$/, "");
  const appUrl = (
    trimEnv("APP_URL") ||
    trimEnv("NEXT_PUBLIC_URL") ||
    "http://localhost:3000"
  ).replace(/\/$/, "");
  const redirectUri =
    trimEnv("COGNITO_REDIRECT_URI") ||
    trimEnv("COGNITO_CALLBACK_URL") ||
    `${appUrl}/api/cognito/callback`;
  const logoutUri =
    trimEnv("COGNITO_LOGOUT_URI") ||
    trimEnv("COGNITO_LOGOUT_URL") ||
    appUrl;
  const configuredScopes = trimEnv("COGNITO_SCOPES");
  const scopes = configuredScopes || "openid email profile";

  return {
    region,
    userPoolId,
    clientId,
    clientSecret,
    issuer,
    domain,
    appUrl,
    redirectUri,
    logoutUri,
    scopes,
    hasExplicitScopes: Boolean(configuredScopes),
  };
}

export function isCognitoConfigured() {
  const cfg = getCognitoConfig();
  return Boolean(
    cfg.userPoolId &&
      cfg.clientId &&
      cfg.clientSecret &&
      cfg.issuer &&
      cfg.domain &&
      cfg.redirectUri,
  );
}

function assertCognitoConfigured() {
  const cfg = getCognitoConfig();
  const missing = [];
  if (!cfg.userPoolId) missing.push("COGNITO_USER_POOL_ID");
  if (!cfg.clientId) missing.push("COGNITO_CLIENT_ID");
  if (!cfg.clientSecret) missing.push("COGNITO_CLIENT_SECRET");
  if (!cfg.issuer) missing.push("COGNITO_ISSUER");
  if (!cfg.domain) missing.push("COGNITO_DOMAIN");
  if (!cfg.redirectUri) missing.push("COGNITO_REDIRECT_URI");

  if (missing.length > 0) {
    throw new Error(
      `Amazon Cognito is not fully configured. Missing environment variable(s): ${missing.join(", ")}`,
    );
  }
  return cfg;
}

export function getPublicAppOrigin(request) {
  const cfg = getCognitoConfig();
  try {
    return new URL(cfg.redirectUri).origin;
  } catch {
    if (cfg.appUrl) return cfg.appUrl;
    return request?.nextUrl?.origin || "http://localhost:3000";
  }
}

export function sanitizeReturnTo(rawValue) {
  if (typeof rawValue !== "string") return "/";
  const trimmed = rawValue.trim();
  if (!trimmed) return "/";
  // Allow only relative same-origin paths; block protocol-relative URLs and backslashes.
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return "/";
  }
  // Avoid redirecting back into auth callback/login loops.
  if (trimmed.startsWith("/api/cognito/")) {
    return "/";
  }
  return trimmed;
}

export function isSameOriginRequest(request) {
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite === "cross-site") return false;

  const origin = request.headers.get("origin");
  if (!origin) return true;

  try {
    const originHost = new URL(origin).host;
    const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
    const requestHost = forwardedHost || request.headers.get("host");
    const configuredHost = new URL(getPublicAppOrigin(request)).host;
    return originHost === requestHost || originHost === configuredHost;
  } catch {
    return false;
  }
}

function getCookieEncryptionKey() {
  const rawSecret =
    trimEnv("AUTH_SESSION_SECRET") ||
    trimEnv("COGNITO_CLIENT_SECRET") ||
    trimEnv("NEXTAUTH_SECRET");

  if (!rawSecret) {
    throw new Error("Missing AUTH_SESSION_SECRET for secure cookie encryption.");
  }

  return Buffer.from(
    crypto.hkdfSync(
      "sha256",
      Buffer.from(rawSecret, "utf8"),
      Buffer.from("kickflow-cognito-cookie-salt-v1", "utf8"),
      Buffer.from("kickflow-aes-256-gcm-v1", "utf8"),
      32,
    ),
  );
}

export function sealCookiePayload(payload) {
  const key = getCookieEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const serialized = JSON.stringify(payload);
  const encrypted = Buffer.concat([cipher.update(serialized, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return [
    COOKIE_ENCRYPTION_VERSION,
    iv.toString("base64url"),
    authTag.toString("base64url"),
    encrypted.toString("base64url"),
  ].join(".");
}

export function unsealCookiePayload(sealedValue) {
  if (typeof sealedValue !== "string" || !sealedValue) return null;
  const parts = sealedValue.split(".");
  if (parts.length !== 4 || parts[0] !== COOKIE_ENCRYPTION_VERSION) return null;

  try {
    const key = getCookieEncryptionKey();
    const iv = Buffer.from(parts[1], "base64url");
    const authTag = Buffer.from(parts[2], "base64url");
    const encrypted = Buffer.from(parts[3], "base64url");
    if (iv.length !== 12 || authTag.length !== 16) return null;

    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
    return JSON.parse(decrypted.toString("utf8"));
  } catch {
    return null;
  }
}

export function getCookieOptions({ maxAge, path = "/" } = {}) {
  const isSecure =
    process.env.NODE_ENV === "production" ||
    getCognitoConfig().redirectUri.startsWith("https://");

  return {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecure,
    path,
    ...(typeof maxAge === "number" ? { maxAge } : {}),
  };
}

export async function getOidcConfiguration() {
  const cfg = assertCognitoConfigured();
  const cacheKey = `${cfg.issuer}::${cfg.clientId}`;

  if (
    globalCache.__kickflowOidcConfigPromise &&
    globalCache.__kickflowOidcConfigKey === cacheKey
  ) {
    return globalCache.__kickflowOidcConfigPromise;
  }

  const discoveryPromise = client
    .discovery(
      new URL(cfg.issuer),
      cfg.clientId,
      undefined,
      client.ClientSecretBasic(cfg.clientSecret),
    )
    .catch((error) => {
      globalCache.__kickflowOidcConfigPromise = null;
      globalCache.__kickflowOidcConfigKey = null;
      throw error;
    });

  globalCache.__kickflowOidcConfigKey = cacheKey;
  globalCache.__kickflowOidcConfigPromise = discoveryPromise;
  return discoveryPromise;
}

function getAccessTokenVerifier() {
  const cfg = assertCognitoConfigured();
  const cacheKey = `access::${cfg.userPoolId}::${cfg.clientId}`;
  if (
    globalCache.__kickflowCognitoAccessVerifier &&
    globalCache.__kickflowCognitoAccessVerifierKey === cacheKey
  ) {
    return globalCache.__kickflowCognitoAccessVerifier;
  }

  const verifier = CognitoJwtVerifier.create({
    userPoolId: cfg.userPoolId,
    tokenUse: "access",
    clientId: cfg.clientId,
  });

  globalCache.__kickflowCognitoAccessVerifierKey = cacheKey;
  globalCache.__kickflowCognitoAccessVerifier = verifier;
  return verifier;
}

function getIdTokenVerifier() {
  const cfg = assertCognitoConfigured();
  const cacheKey = `id::${cfg.userPoolId}::${cfg.clientId}`;
  if (
    globalCache.__kickflowCognitoIdVerifier &&
    globalCache.__kickflowCognitoIdVerifierKey === cacheKey
  ) {
    return globalCache.__kickflowCognitoIdVerifier;
  }

  const verifier = CognitoJwtVerifier.create({
    userPoolId: cfg.userPoolId,
    tokenUse: "id",
    clientId: cfg.clientId,
  });

  globalCache.__kickflowCognitoIdVerifierKey = cacheKey;
  globalCache.__kickflowCognitoIdVerifier = verifier;
  return verifier;
}

export async function verifyCognitoAccessToken(accessToken) {
  if (typeof accessToken !== "string" || !accessToken.trim()) {
    return null;
  }
  const verifier = getAccessTokenVerifier();
  return verifier.verify(accessToken);
}

export async function verifyCognitoIdToken(idToken) {
  if (typeof idToken !== "string" || !idToken.trim()) {
    return null;
  }
  const verifier = getIdTokenVerifier();
  return verifier.verify(idToken);
}

// Reads only the `exp` claim to decide whether proxy.js should run a proactive refresh.
// Never used to trust token authenticity; full JWKS verification always runs in auth.js.
export function peekJwtExpirySeconds(jwtToken) {
  if (typeof jwtToken !== "string") return null;
  const parts = jwtToken.split(".");
  if (parts.length !== 3) return null;
  try {
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
    return typeof payload?.exp === "number" ? payload.exp : null;
  } catch {
    return null;
  }
}

export function isAccessTokenExpiringSoon(accessToken, leewaySeconds = REFRESH_LEEWAY_SECONDS) {
  const exp = peekJwtExpirySeconds(accessToken);
  if (!exp) return true;
  const nowSeconds = Math.floor(Date.now() / 1000);
  return exp <= nowSeconds + leewaySeconds;
}

export async function createCognitoAuthorizationRequest({
  provider = null,
  screenHint = null,
  returnTo = "/",
  scopeOverride = null,
} = {}) {
  const cfg = assertCognitoConfigured();
  const oidcConfig = await getOidcConfiguration();

  const state = client.randomState();
  const nonce = client.randomNonce();
  const codeVerifier = client.randomPKCECodeVerifier();
  const codeChallenge = await client.calculatePKCECodeChallenge(codeVerifier);
  const safeReturnTo = sanitizeReturnTo(returnTo);
  const requestedScope = scopeOverride || cfg.scopes;

  const params = {
    redirect_uri: cfg.redirectUri,
    scope: requestedScope,
    code_challenge: codeChallenge,
    code_challenge_method: "S256",
    state,
    nonce,
  };

  if (provider === "Google") {
    params.identity_provider = "Google";
  }
  if (screenHint === "signup") {
    params.screen_hint = "signup";
  }

  const authorizationUrl = client.buildAuthorizationUrl(oidcConfig, params);
  const sealedTx = sealCookiePayload({
    state,
    nonce,
    codeVerifier,
    returnTo: safeReturnTo,
    provider,
    requestedScope,
    createdAt: Date.now(),
  });

  return {
    authorizationUrl,
    sealedTx,
    txMaxAgeSeconds: TX_MAX_AGE_SECONDS,
  };
}

export async function exchangeCognitoAuthorizationCode(searchString, sealedTxCookie) {
  const cfg = assertCognitoConfigured();
  const tx = unsealCookiePayload(sealedTxCookie);

  if (!tx?.state || !tx?.nonce || !tx?.codeVerifier) {
    const err = new Error("Missing or invalid OAuth transaction state.");
    err.code = "OAUTH_TX_INVALID";
    throw err;
  }

  if (typeof tx.createdAt === "number" && Date.now() - tx.createdAt > TX_MAX_AGE_SECONDS * 1000) {
    const err = new Error("OAuth sign-in session expired. Please try signing in again.");
    err.code = "OAUTH_TX_EXPIRED";
    throw err;
  }

  const oidcConfig = await getOidcConfiguration();
  // Always use the registered COGNITO_REDIRECT_URI origin/path so reverse proxies never break token exchange.
  const callbackUrl = new URL(cfg.redirectUri);
  callbackUrl.search = searchString.startsWith("?") ? searchString : `?${searchString}`;

  const tokenSet = await client.authorizationCodeGrant(oidcConfig, callbackUrl, {
    pkceCodeVerifier: tx.codeVerifier,
    expectedState: tx.state,
    expectedNonce: tx.nonce,
    idTokenExpected: true,
  });

  if (!tokenSet.access_token || !tokenSet.id_token) {
    const err = new Error("Cognito did not return expected OAuth tokens.");
    err.code = "OAUTH_TOKENS_MISSING";
    throw err;
  }

  // Independently verify both ID and access tokens against Cognito JWKS (signature, iss, aud/client_id, token_use, exp).
  const [verifiedIdToken, verifiedAccessToken] = await Promise.all([
    verifyCognitoIdToken(tokenSet.id_token),
    verifyCognitoAccessToken(tokenSet.access_token),
  ]);

  if (!verifiedIdToken || !verifiedAccessToken) {
    const err = new Error("Cognito token verification failed.");
    err.code = "TOKEN_VERIFICATION_FAILED";
    throw err;
  }

  if (verifiedIdToken.sub !== verifiedAccessToken.sub) {
    const err = new Error("Cognito token subject mismatch.");
    err.code = "TOKEN_SUB_MISMATCH";
    throw err;
  }

  if (verifiedIdToken.nonce !== tx.nonce) {
    const err = new Error("Cognito ID token nonce mismatch.");
    err.code = "TOKEN_NONCE_MISMATCH";
    throw err;
  }

  const accessMaxAge =
    typeof tokenSet.expires_in === "number" && tokenSet.expires_in > 0
      ? tokenSet.expires_in
      : DEFAULT_ACCESS_MAX_AGE_SECONDS;

  return {
    accessToken: tokenSet.access_token,
    refreshToken: tokenSet.refresh_token || null,
    accessMaxAge,
    verifiedIdToken,
    verifiedAccessToken,
    returnTo: sanitizeReturnTo(tx.returnTo),
  };
}

export async function fetchCognitoUserInfo(accessToken, expectedSubject) {
  if (typeof accessToken !== "string" || !accessToken.trim() || !expectedSubject) {
    return null;
  }

  try {
    const oidcConfig = await getOidcConfiguration();
    return await client.fetchUserInfo(oidcConfig, accessToken, expectedSubject);
  } catch (error) {
    console.error("Cognito UserInfo fetch failed:", error?.message || error);
    return null;
  }
}

export async function refreshCognitoSessionTokens(sealedRefreshTokenCookie) {
  const payload = unsealCookiePayload(sealedRefreshTokenCookie);
  const refreshToken = payload?.refreshToken;
  if (typeof refreshToken !== "string" || !refreshToken) {
    return null;
  }

  const oidcConfig = await getOidcConfiguration();
  const tokenSet = await client.refreshTokenGrant(oidcConfig, refreshToken);
  if (!tokenSet?.access_token) {
    return null;
  }

  const verifiedAccessToken = await verifyCognitoAccessToken(tokenSet.access_token);
  if (!verifiedAccessToken) {
    return null;
  }

  const accessMaxAge =
    typeof tokenSet.expires_in === "number" && tokenSet.expires_in > 0
      ? tokenSet.expires_in
      : DEFAULT_ACCESS_MAX_AGE_SECONDS;

  const rotatedRefreshToken = tokenSet.refresh_token || null;

  return {
    accessToken: tokenSet.access_token,
    accessMaxAge,
    sealedRefreshToken: rotatedRefreshToken
      ? sealCookiePayload({ refreshToken: rotatedRefreshToken })
      : null,
    verifiedAccessToken,
  };
}

export async function globalSignOutCognitoAccessToken(accessToken) {
  if (typeof accessToken !== "string" || !accessToken.trim()) {
    return;
  }

  try {
    const idpClient = getCognitoIdpClient();
    await idpClient.send(
      new GlobalSignOutCommand({
        AccessToken: accessToken,
      }),
    );
  } catch (error) {
    // Token may already be expired or revoked; cookie cleanup still proceeds.
    if (error?.name !== "NotAuthorizedException") {
      console.error("Cognito GlobalSignOut failed:", error?.message || error);
    }
  }
}

export async function revokeCognitoRefreshToken(sealedRefreshTokenCookie) {
  const payload = unsealCookiePayload(sealedRefreshTokenCookie);
  const refreshToken = payload?.refreshToken;
  if (typeof refreshToken !== "string" || !refreshToken) {
    return;
  }

  try {
    const oidcConfig = await getOidcConfiguration();
    await client.tokenRevocation(oidcConfig, refreshToken);
  } catch (error) {
    console.error("Cognito refresh token revocation failed:", error?.message || error);
  }
}

export function buildCognitoLogoutUrl() {
  const cfg = assertCognitoConfigured();
  const logoutUrl = new URL(`${cfg.domain}/logout`);
  logoutUrl.searchParams.set("client_id", cfg.clientId);
  logoutUrl.searchParams.set("logout_uri", cfg.logoutUri);
  return logoutUrl.toString();
}

export function setAuthCookiesOnResponse(response, { accessToken, accessMaxAge, refreshToken }) {
  response.cookies.set(
    COGNITO_ACCESS_COOKIE,
    accessToken,
    getCookieOptions({ maxAge: accessMaxAge ?? DEFAULT_ACCESS_MAX_AGE_SECONDS, path: "/" }),
  );

  if (refreshToken) {
    response.cookies.set(
      COGNITO_REFRESH_COOKIE,
      sealCookiePayload({ refreshToken }),
      getCookieOptions({ maxAge: REFRESH_MAX_AGE_SECONDS, path: "/" }),
    );
  }
}

export function clearAuthCookiesOnResponse(response) {
  response.cookies.set(COGNITO_ACCESS_COOKIE, "", getCookieOptions({ maxAge: 0, path: "/" }));
  response.cookies.set(COGNITO_REFRESH_COOKIE, "", getCookieOptions({ maxAge: 0, path: "/" }));
  response.cookies.set(
    COGNITO_TX_COOKIE,
    "",
    getCookieOptions({ maxAge: 0, path: "/api/cognito" }),
  );
}

// ==============================================================================
// Cognito Identity Provider SDK (Password Recovery — Forgot / Confirm Reset)
// ==============================================================================

function getCognitoIdpClient() {
  const cfg = assertCognitoConfigured();
  if (
    globalCache.__kickflowCognitoIdpClient &&
    globalCache.__kickflowCognitoIdpClientRegion === cfg.region
  ) {
    return globalCache.__kickflowCognitoIdpClient;
  }

  const idpClient = new CognitoIdentityProviderClient({ region: cfg.region });
  globalCache.__kickflowCognitoIdpClientRegion = cfg.region;
  globalCache.__kickflowCognitoIdpClient = idpClient;
  return idpClient;
}

export function computeCognitoSecretHash(username) {
  const cfg = assertCognitoConfigured();
  return crypto
    .createHmac("sha256", cfg.clientSecret)
    .update(`${username}${cfg.clientId}`)
    .digest("base64");
}

export async function initiateCognitoForgotPassword(rawEmail) {
  const cfg = assertCognitoConfigured();
  const username = String(rawEmail ?? "").trim().toLowerCase();
  const idpClient = getCognitoIdpClient();

  const command = new ForgotPasswordCommand({
    ClientId: cfg.clientId,
    SecretHash: computeCognitoSecretHash(username),
    Username: username,
  });

  return idpClient.send(command);
}

export async function confirmCognitoForgotPassword(rawEmail, confirmationCode, newPassword) {
  const cfg = assertCognitoConfigured();
  const username = String(rawEmail ?? "").trim().toLowerCase();
  const code = String(confirmationCode ?? "").trim();
  const idpClient = getCognitoIdpClient();

  const command = new ConfirmForgotPasswordCommand({
    ClientId: cfg.clientId,
    SecretHash: computeCognitoSecretHash(username),
    Username: username,
    ConfirmationCode: code,
    Password: newPassword,
  });

  return idpClient.send(command);
}

// ==============================================================================
// Cognito Identity Provider SDK (Direct Sign-Up, OTP Confirmation & SRP Sign-In)
// ==============================================================================

export async function signUpCognitoUser({ fullName, email, password }) {
  const cfg = assertCognitoConfigured();
  const normalizedEmail = String(email ?? "").trim().toLowerCase();
  const cleanName = String(fullName ?? "").trim();
  const idpClient = getCognitoIdpClient();

  const userAttributes = [{ Name: "email", Value: normalizedEmail }];
  if (cleanName) {
    userAttributes.push({ Name: "name", Value: cleanName });
  }

  const command = new SignUpCommand({
    ClientId: cfg.clientId,
    SecretHash: computeCognitoSecretHash(normalizedEmail),
    Username: normalizedEmail,
    Password: password,
    UserAttributes: userAttributes,
  });

  return idpClient.send(command);
}

export async function confirmCognitoSignUp(rawEmail, confirmationCode) {
  const cfg = assertCognitoConfigured();
  const normalizedEmail = String(rawEmail ?? "").trim().toLowerCase();
  const code = String(confirmationCode ?? "").trim();
  const idpClient = getCognitoIdpClient();

  const command = new ConfirmSignUpCommand({
    ClientId: cfg.clientId,
    SecretHash: computeCognitoSecretHash(normalizedEmail),
    Username: normalizedEmail,
    ConfirmationCode: code,
  });

  return idpClient.send(command);
}

export async function resendCognitoConfirmationCode(rawEmail) {
  const cfg = assertCognitoConfigured();
  const normalizedEmail = String(rawEmail ?? "").trim().toLowerCase();
  const idpClient = getCognitoIdpClient();

  const command = new ResendConfirmationCodeCommand({
    ClientId: cfg.clientId,
    SecretHash: computeCognitoSecretHash(normalizedEmail),
    Username: normalizedEmail,
  });

  return idpClient.send(command);
}

export async function authenticateCognitoUserWithSrp(rawEmail, password) {
  const cfg = assertCognitoConfigured();
  const normalizedEmail = String(rawEmail ?? "").trim().toLowerCase();
  const idpClient = getCognitoIdpClient();
  const srpSession = createSrpSession();

  const initResponse = await idpClient.send(
    new InitiateAuthCommand({
      AuthFlow: "USER_SRP_AUTH",
      ClientId: cfg.clientId,
      AuthParameters: {
        USERNAME: normalizedEmail,
        SRP_A: srpSession.srpA,
        SECRET_HASH: computeCognitoSecretHash(normalizedEmail),
      },
    }),
  );

  if (initResponse.ChallengeName !== "PASSWORD_VERIFIER" || !initResponse.ChallengeParameters) {
    const err = new Error("Unsupported Cognito authentication challenge.");
    err.code = "UNSUPPORTED_CHALLENGE";
    throw err;
  }

  const {
    SALT: saltHex,
    SRP_B: srpBHex,
    SECRET_BLOCK: secretBlockBase64,
    USER_ID_FOR_SRP: userIdForSrp,
  } = initResponse.ChallengeParameters;

  const { timestamp, signature } = computeCognitoSrpSignature({
    userPoolId: cfg.userPoolId,
    userIdForSrp,
    password,
    saltHex,
    srpBHex,
    secretBlockBase64,
    srpSession,
  });

  const challengeResponse = await idpClient.send(
    new RespondToAuthChallengeCommand({
      ClientId: cfg.clientId,
      ChallengeName: "PASSWORD_VERIFIER",
      ChallengeResponses: {
        USERNAME: userIdForSrp,
        PASSWORD_CLAIM_SECRET_BLOCK: secretBlockBase64,
        PASSWORD_CLAIM_SIGNATURE: signature,
        TIMESTAMP: timestamp,
        SECRET_HASH: computeCognitoSecretHash(userIdForSrp),
      },
    }),
  );

  const authResult = challengeResponse.AuthenticationResult;
  if (!authResult?.AccessToken || !authResult?.IdToken) {
    const err = new Error("Cognito did not return expected authentication tokens.");
    err.code = "AUTH_TOKENS_MISSING";
    throw err;
  }

  const [verifiedIdToken, verifiedAccessToken] = await Promise.all([
    verifyCognitoIdToken(authResult.IdToken),
    verifyCognitoAccessToken(authResult.AccessToken),
  ]);

  if (!verifiedIdToken || !verifiedAccessToken || verifiedIdToken.sub !== verifiedAccessToken.sub) {
    const err = new Error("Cognito token verification failed.");
    err.code = "TOKEN_VERIFICATION_FAILED";
    throw err;
  }

  const accessMaxAge =
    typeof authResult.ExpiresIn === "number" && authResult.ExpiresIn > 0
      ? authResult.ExpiresIn
      : DEFAULT_ACCESS_MAX_AGE_SECONDS;

  return {
    accessToken: authResult.AccessToken,
    refreshToken: authResult.RefreshToken || null,
    accessMaxAge,
    verifiedIdToken,
    verifiedAccessToken,
  };
}
