import crypto from "crypto";

export default function hashApiKey(rawKey) {
  return crypto
    .createHmac("sha256", process.env.API_KEY_HMAC_SECRET)
    .update(rawKey)
    .digest("hex");
}
