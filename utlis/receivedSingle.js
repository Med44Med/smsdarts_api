import supabase from "../lib/supabase.js";
import { getTokens, decreaseTokens } from "../lib/tokens.js";
import { insertLog } from "../lib/insertLog.js";
import { handleWebhook } from "../lib/webhooks.js";

const receivedSingle = async ({ payload, ws, clients }) => {
  console.log("Received single message payload:", payload);

  const { client, plan_id, permissions, id: deviceId } = ws;
  const { phone_number, message, id, created_at } = payload;

  const { tokens, error: errorGettingToken } = await getTokens(plan_id);

  if (errorGettingToken) {
    ws.send(
      JSON.stringify({
        type: "received_sms_failed",
        payload: { error: errorGettingToken },
      }),
    );
    return;
  }
  if (tokens === 0) {
    ws.send(
      JSON.stringify({
        type: "received_sms_failed",
        payload: { error: "No tokens available for this plan" },
      }),
    );
    return;
  }

  if (!permissions.incoming) {
    ws.send(
      JSON.stringify({
        type: "received_sms_failed",
        payload: { error: "Permission denied for incoming messages" },
      }),
    );
    return;
  }

  const { data, error: receivedSMSError } = await supabase
    .from("messages")
    .insert([
      {
        id,
        created_at: new Date(created_at).toISOString(),
        phone_number,
        message,
        plan_id: plan_id,
        user_id: client,
        device_id: deviceId,
        operation: "incoming",
        status: "success",
      },
    ])
    .select("*")
    .single();

  if (receivedSMSError) {
    ws.send(
      JSON.stringify({
        type: "received_sms_failed",
        payload: { error: receivedSMSError },
      }),
    );
    return;
  }
  const [{ error: decreaseTokenError }, { error: insertLogsError }] =
    await Promise.all([
      decreaseTokens(plan_id, tokens),
      insertLog({
        userId: client,
        type: "message",
        message: "incoming",
        ref: id,
      }),
    ]);

  if (decreaseTokenError) {
    ws.send(
      JSON.stringify({
        type: "received_sms_failed",
        payload: { error: "Failed to update token " },
      }),
    );
  }
  if (insertLogsError) {
    ws.send(
      JSON.stringify({
        type: "received_sms_failed",
        payload: { error: "Failed to insert log" },
      }),
    );
  }
  const { success } = await handleWebhook(
    ws.webhooks,
    "received",
    client,
    data?.id,
  );
  const clientWs = clients.get(client);
  if (!clientWs) return;
  clientWs.send(
    JSON.stringify({
      type: "received_sms",
      payload: { ...data, webhook: success },
    }),
  );
};
export default receivedSingle;
