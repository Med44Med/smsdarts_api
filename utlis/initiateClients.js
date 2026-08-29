import supabase from "../lib/supabase.js";

const initiateClients = async ({ id, ws, clients, devices }) => {
  const { data: clientData, error: clientError } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", id)
    .single();

  if (clientError || !clientData) {
    ws.close(1008, "Invalid client ID or client not found");
    return;
  }

  const { data: linkedDevices, error: linkedDevicesError } = await supabase
    .from("devices")
    .select("*")
    .eq("user_id", id);

  if (linkedDevicesError) {
    ws.close(1011, `Internal Server Error: ${linkedDevicesError.message}`);
    return;
  }

  if (linkedDevices.length === 0) {
    ws.send(
      JSON.stringify({
        type: "device_status",
        payload: {
          status: "no_devices",
        },
      }),
    );
    ws.user = clientData;
    ws.type = "client";
    ws.linkedDevices = [];
    clients.set(id, ws);

    return { clientID: id, deviceID: [] };
  }

  let linkedDevicesID = [];

  linkedDevices.forEach((device) => {
    if (!device.device_key) {
      ws.send(
        JSON.stringify({
          type: "device_status",
          payload: {
            id: device.id,
            status: "unverified",
          },
        }),
      );
    } else {
      const deviceWs = devices.get(device.id);
      if (deviceWs) {
        deviceWs.send(
          JSON.stringify({
            type: "get_device_status",
          }),
        );
        ws.send(
          JSON.stringify({
            type: "device_status",
            payload: {
              id: device.id,
              status: "online",
              last_seen: device.last_seen,
            },
          }),
        );
      } else {
        ws.send(
          JSON.stringify({
            type: "device_status",
            payload: {
              id: device.id,
              status: "offline",
              last_seen: device.last_seen,
            },
          }),
        );
      }

      linkedDevicesID.push(device.device_key);
    }
  });
  ws.user = clientData;
  ws.type = "client";
  ws.linkedDevices = linkedDevicesID;
  clients.set(id, ws);

  return { clientID: id, deviceID: linkedDevicesID };
};
export default initiateClients;
