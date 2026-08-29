import supabase from "../lib/supabase.js";

const initiateDevices = async ({ id, ws, clients, devices }) => {
  const { data, error } = await supabase
    .from("devices")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !data) {
    ws.close(1008, "Invalid device ID or device not found");
    return;
  }

  const clientID = data.user_id;
  const deviceID = data.id;

  const { data: planData, error: planError } = await supabase
    .from("plans")
    .select("id")
    .eq("user_id", data.user_id)
    .single();

  if (planError || !planData) {
    ws.close(1008, "Invalid plan ID or plan not found");
    return;
  }

  const clientIsOnline = clients.has(clientID);

  if (clientIsOnline) {
    const clientWs = clients.get(clientID);
    clientWs.send(
      JSON.stringify({
        type: "device_status",
        payload: {
          id: data.id,
          status: "online",
        },
      }),
    );
  }

  ws.type = "device";
  ws.id = deviceID;
  ws.client = clientID;
  ws.plan_id = planData.id;
  ws.permissions = data.permissions;
  ws.webhooks = data.webhooks;
  ws.isAlive = true;
  devices.set(deviceID, ws);

  return { clientID, deviceID };
};

export default initiateDevices;
