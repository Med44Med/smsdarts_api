import supabase from "../lib/supabase.js";
import { getTokens, decreaseTokens } from "../lib/tokens.js";
import { insertLog } from "../lib/insertLog.js";

const sendSingle = async ({ payload, ws, devices }) => {
  const {
    id,
    user_id,
    plan_id,
    created_at,
    phone_number,
    message,
    device,
    schedule,
    is_encrypted,
  } = payload;

  const { tokens, error: errorGettingToken } = await getTokens(plan_id);

  if (errorGettingToken) {
    ws.send(
      JSON.stringify({
        type: "sms_response_failed",
        payload: { error: "No tokens available for this plan" },
      }),
    );
    return;
  }

  if (schedule) {
    const { error: scheduledError } = await supabase.from("messages").insert([
      {
        id,
        created_at,
        phone_number,
        message,
        user_id,
        plan_id,
        operation: "outgoing",
        status: "scheduled",
        scheduled_at: schedule,
        device_id: device,
        is_encrypted,
      },
    ]);
    if (scheduledError) {
      ws.send(
        JSON.stringify({
          type: "sms_response_failed",
          payload: { error: "failed_to_insert_scheduled_message", id },
        }),
      );
      return;
    }
    const { error: decreaseTokenError } = await decreaseTokens(plan_id, tokens);

    if (decreaseTokenError) {
      ws.send(
        JSON.stringify({
          type: "sms_response_failed",
          payload: { error: "Failed to update token" },
        }),
      );
    }

    const { error: insertLogsError } = await insertLog({
      userId: user_id,
      type: "message",
      message: "scheduled",
      ref: id,
    });
    if (insertLogsError) {
      ws.send(
        JSON.stringify({
          type: "sms_response_failed",
          payload: { error: "Failed to insert log" },
        }),
      );
    }
    ws.send(
      JSON.stringify({
        type: "sms_response_success",
        payload: { status: "scheduled", id },
      }),
    );
    return;
  }

  const { error } = await supabase.from("messages").insert([
    {
      id,
      plan_id,
      created_at,
      phone_number,
      message,
      user_id,
      operation: "outgoing",
      status: "pending",
      device_id: device,
      is_encrypted,
    },
  ]);
  if (error) {
    ws.send(
      JSON.stringify({
        type: "sms_response_failed",
        payload: {
          error: "failed_to_save_message",
          message: error.message,
          id,
        },
      }),
    );

    return;
  }

  const deviceWs = devices.get(device);

  if (!deviceWs) {
    ws.send(
      JSON.stringify({
        type: "sms_response_failed",
        payload: { error: "device_not_found", id },
      }),
    );

    const { error: updateError } = await supabase
      .from("messages")
      .update({ status: "failed" })
      .eq("id", id);
    if (updateError) {
      console.error("failed_to_update_message_status:", updateError.message);
    }

    return;
  }

  const { error: decreaseTokenError } = await decreaseTokens(plan_id, tokens);

  if (decreaseTokenError) {
    ws.send(
      JSON.stringify({
        type: "sms_response_failed",
        payload: { error: "Failed to update token" },
      }),
    );
  }

  const { error: insertLogsError } = await insertLog({
    userId: user_id,
    type: "message",
    message: "outgoing",
    ref: id,
  });
  if (insertLogsError) {
    ws.send(
      JSON.stringify({
        type: "sms_response_failed",
        payload: { error: "Failed to insert log" },
      }),
    );
  }

  deviceWs.send(
    JSON.stringify({
      type: "send_sms",
      payload: { phone_number, message, id, created_at },
    }),
  );
};

export default sendSingle;
