import { insertLog } from "./insertLog.js";

const handleWebhook = async (webhooks, event, client, message_id) => {
  const webhook = webhooks.filter((w) => w.event === event && w.is_active);
  if (webhook.length === 0) {
    return { success: false };
  }
  const body = JSON.stringify({
    message: webhook.message ? webhook.message : null,
    phone_number: webhook.phone_number ? webhook.phone_number : null,
    timestamp: webhook.timestamp ? webhook.timestamp : null,
  });
  try {
    const response = await fetch(webhook.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body,
    });
    if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
    await insertLog({
      user_id: client,
      type: "webhook",
      message: `Webhook sent to ${webhook.url} for event ${event}`,
      ref: message_id,
    });
    return { success: true };
  } catch (err) {
    console.error(`Error sending webhook to ${webhook.url}:`, err);
    await insertLog({
      user_id: client,
      type: "webhook",
      message: `Webhook failed to send to ${webhook.url} for event ${event}`,
      ref: message_id,
    });
    return { success: false };
  }
};
export { handleWebhook };
