import supabase from "../lib/supabase.js";

const resendSingle = async ({ payload, ws, devices }) => {
  const { id } = payload;
  const { data, error } = await supabase
    .from("messages")
    .update({ created_at: new Date().toISOString(), status: "pending" })
    .eq("id", id)
    .select("*")
    .single();
  if (error) {
    ws.send(
      JSON.stringify({
        type: "sms_response_failed",
        payload: { error: "failed_to_fetch_message", id },
      }),
    );
    return;
  }
  const deviceWs = devices.get(data?.device_id);

  if (!deviceWs) {
    ws.send(
      JSON.stringify({
        type: "sms_response_failed",
        payload: { error: "device_not_found", id },
      }),
    );
    if (data.status === "failed") return;
    const { error: updateError } = await supabase
      .from("messages")
      .update({ status: "failed" })
      .eq("id", id);
    if (updateError) {
      console.error("Failed to update message status:", updateError.message);
    }
    return;
  }

  deviceWs.send(
    JSON.stringify({
      type: "send_sms",
      payload: {
        phone_number: data.phone_number,
        message: data.message,
        id: data.id,
      },
    }),
  );

};
export default resendSingle;
