import supabase from "../../lib/supabase.js";

const sendBulk = async (req, res, wss) => {
  const { user_id, device_id } = req;
  const { bulk_list } = req.body;

  if (!Array.isArray(bulk_list) || bulk_list.length === 0) {
    return res.status(400).json({ error: "bulk_list must be a non-empty array" });
  }

  const [userResult, planResult] = await Promise.all([
    supabase.from("profiles").select("config").eq("id", user_id).single(),
    supabase
      .from("plans")
      .select("quota, start, end")
      .eq("user_id", user_id)
      .lte("start", new Date().toISOString())
      .gte("end", new Date().toISOString())
      .single(),
  ]);

  if (userResult.error || !userResult.data) {
    return res.status(404).json({ error: "User not found", details: userResult.error?.message });
  }

  const { time_interval, email_notification } = userResult.data.config;
  const quota = planResult.error || !planResult.data ? 50 : planResult.data.quota;

  const planStart = planResult.data?.start;
  const planEnd = planResult.data?.end;

  let countQuery = supabase
    .from("messages")
    .select("id", { count: "exact", head: true }) 
    .eq("user_id", user_id);

  if (planStart && planEnd) {
    countQuery = countQuery.gte("created_at", planStart).lte("created_at", planEnd);
  }

  const { count: sentCount, error: countError } = await countQuery;

  if (countError) {
    return res.status(500).json({ error: "Failed to retrieve sent message count" });
  }

  if (sentCount + bulk_list.length > quota) {
    if (email_notification) {
      // Send quota exceeded email
    }
    return res.status(403).json({
      error: "Message quota exceeded",
      details: `${sentCount}/${quota} messages used.`,
    });
  }

  const clientDevice = [...wss.clients].find((client) => client.device_id === device_id);
  if (!clientDevice) {
    return res.status(404).json({ error: "Device is not connected" });
  }

  const messagesToInsert = bulk_list.map((element) => ({
    client: device_id,
    to: element.to,
    message: element.message,
    operation: "outgoing",
    user_id,
  }));

  const { error: insertError } = await supabase.from("messages").insert(messagesToInsert);
  if (insertError) {
    return res.status(500).json({
      error: "Failed to insert messages into database",
      details: insertError.message,
    });
  }

  res.status(200).json({ message: `${bulk_list.length} messages queued for delivery.` });

  (async () => {
    const interval = time_interval || 2000;
    for (const element of bulk_list) {
      if (clientDevice.readyState === clientDevice.OPEN) {
        clientDevice.send(JSON.stringify({ type: "send_message", payload: element }));
      }
      await new Promise((resolve) => setTimeout(resolve, interval));
    }
  })();
};

export default sendBulk;