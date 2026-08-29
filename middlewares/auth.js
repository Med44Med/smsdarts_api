// middleware/apiKeyAuth.js
import supabase from "../lib/supabase.js";
import hashApiKey from "../lib/hash.js";

export default async function apiKeyAuth(req, res, next) {
  const authHeader = req.headers["authorization"];
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Missing API key" });
  }

  const incomingKey = authHeader.split(" ")[1];
  const hash = hashApiKey(incomingKey);

  const { data: apiKey, error } = await supabase
    .from("api_keys")
    .select("id, user_id, device_id, is_active")
    .eq("key_hash", hash)
    .single();

  if (error || !apiKey) {
    return res.status(401).json({ error: "Invalid API key" });
  }

  if (!apiKey.is_active) {
    return res.status(403).json({ error: "API key is disabled" });
  }

  req.user_id = apiKey.user_id;
  req.device_id = apiKey.device_id;

  next();
}
