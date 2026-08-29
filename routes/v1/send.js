import supabase from "../../lib/supabase.js";

const send = async (req, res, wss) => {
  const { user_id, device_id } = req;
  const { to, message } = req.body;

  if (!to || !message) {
    return res.status(400).json({ error: "'to' and 'message' are required" });
  }

  const now = new Date().toISOString();

  const [planResult, countResult] = await Promise.all([
    supabase
      .from("plans")
      .select("quota, start, end")
      .eq("user_id", user_id)
      .lte("start", now)
      .gte("end", now)
      .single(),
    supabase
      .from("messages")
      .select("id", { count: "exact", head: true }) // ✅ head:true skips row data
      .eq("user_id", user_id),
  ]);

  const quota =
    planResult.error || !planResult.data ? 50 : planResult.data.quota;

  let sentCount = countResult.count ?? 0;
  if (!countResult.error && planResult.data?.start && planResult.data?.end) {
    const { count: boundedCount, error: boundedError } = await supabase
      .from("messages")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user_id)
      .gte("created_at", planResult.data.start)
      .lte("created_at", planResult.data.end);

    if (!boundedError) sentCount = boundedCount ?? 0;
  }

  if (countResult.error) {
    return res.status(500).json({ error: "Failed to retrieve sent message count" });
  }

  if (sentCount >= quota) {
    return res.status(403).json({
      error: "Message quota exceeded",
      details: `${sentCount}/${quota} messages used.`,
    });
  }

  const clientDevice = [...wss.clients].find(
    (client) => client.device_id === device_id,
  );
  if (!clientDevice) {
    return res.status(404).json({ error: "Device is not connected" });
  }

  const { error: insertError } = await supabase.from("messages").insert({
    client: device_id,
    to,
    message,
    operation: "outgoing",
    user_id,
  });

  if (insertError) {
    return res.status(500).json({
      error: "Failed to insert message into database",
      details: insertError.message,
    });
  }

  clientDevice.send(JSON.stringify({ type: "send_message", payload: { to, message } }));

  return res.status(200).json({ success: true, message: "Message sent" });
};

export default send;