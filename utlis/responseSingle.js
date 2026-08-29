import supabase from "../lib/supabase.js";
import { handleWebhook } from "../lib/webhooks.js";

const responseSingle = async ({ payload, ws, clients }) => {
  const { client, id: device_id } = ws;
  console.log("Received single message payload:", payload);
  const clientWs = clients.get(client);
  const { id, status, error } = payload;
  const { error: updateError } = await supabase
    .from("messages")
    .update({ status })
    .eq("id", id);

  if (updateError) {
    clientWs.send(
      JSON.stringify({
        type: "sms_response_failed",
        payload: { error: "Failed to update message status", id, device_id },
      }),
    );
    return;
  }
  if (status === "success") {
    const { success } = handleWebhook(ws.webhooks, "sent", client, id);
    clientWs.send(
      JSON.stringify({
        type: "sms_response_success",
        payload: { status, id, device_id, webhook: success },
      }),
    );
  } else {
    clientWs.send(
      JSON.stringify({
        type: "sms_response_failed",
        payload: { status, id, device_id, error },
      }),
    );
  }
};
export default responseSingle;
