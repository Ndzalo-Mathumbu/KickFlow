import crypto from "node:crypto";

// Standard AWS Cognito 3072-bit SRP-6a safe prime (N) and generator (g).
const N_HEX =
  "FFFFFFFFFFFFFFFFC90FDAA22168C234C4C6628B80DC1CD1" +
  "29024E088A67CC74020BBEA63B139B22514A08798E3404DD" +
  "EF9519B3CD3A431B302B0A6DF25F14374FE1356D6D51C245" +
  "E485B576625E7EC6F44C42E9A637ED6B0BFF5CB6F406B7ED" +
  "EE386BFB5A899FA5AE9F24117C4B1FE649286651ECE45B3D" +
  "C2007CB8A163BF0598DA48361C55D39A69163FA8FD24CF5F" +
  "83655D23DCA3AD961C62F356208552BB9ED529077096966D" +
  "670C354E4ABC9804F1746C08CA18217C32905E462E36CE3B" +
  "E39E772C180E86039B2783A2EC07A28FB5C55DF06F4C52C9" +
  "DE2BCBF6955817183995497CEA956AE515D2261898FA0510" +
  "15728E5A8AAAC42DAD33170D04507A33A85521ABDF1CBA64" +
  "ECFB850458DBEF0A8AEA71575D060C7DB3970F85A6E1E4C7" +
  "ABF5AE8CDB0933D71E8C94E04A25619DCEE3D2261AD2EE6B" +
  "F12FFA06D98A0864D87602733EC86A64521F2B18177B200C" +
  "BBE117577A615D6C770988C0BAD946E208E24FA074E5AB31" +
  "43DB5BFCE0FD108E4B82D120A93AD2CAFFFFFFFFFFFFFFFF";

const N = BigInt(`0x${N_HEX}`);
const g = 2n;

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function modPow(base, exponent, modulus) {
  let result = 1n;
  let b = ((base % modulus) + modulus) % modulus;
  let e = exponent;
  while (e > 0n) {
    if (e & 1n) result = (result * b) % modulus;
    e >>= 1n;
    b = (b * b) % modulus;
  }
  return result;
}

function padHex(value) {
  let hex = typeof value === "bigint" ? value.toString(16) : String(value).replace(/^0x/i, "");
  if (hex.length % 2 === 1) {
    hex = `0${hex}`;
  } else if (/^[89a-f]/i.test(hex)) {
    hex = `00${hex}`;
  }
  return hex.toLowerCase();
}

function sha256Hex(buffer) {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

function hmacSha256(key, data) {
  return crypto.createHmac("sha256", key).update(data).digest();
}

function computeK() {
  const hashHex = sha256Hex(Buffer.from(`${padHex(N)}${padHex(g)}`, "hex"));
  return BigInt(`0x${hashHex}`);
}

const k = computeK();

export function createSrpSession() {
  let a;
  let A;
  do {
    a = BigInt(`0x${crypto.randomBytes(128).toString("hex")}`) % N;
    A = modPow(g, a, N);
  } while (A % N === 0n);

  return {
    a,
    A,
    srpA: A.toString(16),
  };
}

export function formatCognitoSrpTimestamp(date = new Date()) {
  const dayName = DAYS[date.getUTCDay()];
  const monthName = MONTHS[date.getUTCMonth()];
  const dayOfMonth = date.getUTCDate();
  const hours = String(date.getUTCHours()).padStart(2, "0");
  const minutes = String(date.getUTCMinutes()).padStart(2, "0");
  const seconds = String(date.getUTCSeconds()).padStart(2, "0");
  const year = date.getUTCFullYear();
  return `${dayName} ${monthName} ${dayOfMonth} ${hours}:${minutes}:${seconds} UTC ${year}`;
}

export function computeCognitoSrpSignature({
  userPoolId,
  userIdForSrp,
  password,
  saltHex,
  srpBHex,
  secretBlockBase64,
  srpSession,
}) {
  const poolName = userPoolId.includes("_") ? userPoolId.split("_")[1] : userPoolId;
  const B = BigInt(`0x${srpBHex}`);
  if (B % N === 0n) {
    throw new Error("Invalid SRP challenge parameter B.");
  }

  const uHex = sha256Hex(Buffer.from(`${padHex(srpSession.A)}${padHex(B)}`, "hex"));
  const u = BigInt(`0x${uHex}`);
  if (u === 0n) {
    throw new Error("Invalid SRP scrambling parameter u.");
  }

  const userPasswordHash = sha256Hex(Buffer.from(`${poolName}${userIdForSrp}:${password}`, "utf8"));
  const xHex = sha256Hex(Buffer.from(`${padHex(saltHex)}${userPasswordHash}`, "hex"));
  const x = BigInt(`0x${xHex}`);

  const gModPowX = modPow(g, x, N);
  const intValue = (((B - (k * gModPowX) % N) % N) + N) % N;
  const S = modPow(intValue, srpSession.a + u * x, N);

  const prk = hmacSha256(Buffer.from(padHex(u), "hex"), Buffer.from(padHex(S), "hex"));
  const info = Buffer.concat([Buffer.from("Caldera Derived Key", "utf8"), Buffer.from([1])]);
  const hkdfKey = hmacSha256(prk, info).subarray(0, 16);

  const timestamp = formatCognitoSrpTimestamp(new Date());
  const signaturePayload = Buffer.concat([
    Buffer.from(poolName, "utf8"),
    Buffer.from(userIdForSrp, "utf8"),
    Buffer.from(secretBlockBase64, "base64"),
    Buffer.from(timestamp, "utf8"),
  ]);
  const signature = hmacSha256(hkdfKey, signaturePayload).toString("base64");

  return {
    timestamp,
    signature,
  };
}
