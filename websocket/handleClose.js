import supabase from "../lib/supabase.js";

const handleClose = async ({ role, clientID, deviceID, clients, devices }) => {
  if (role === "client") {
    clients.delete(clientID);
  } else if (role === "device") {
    const { error } = await supabase
      .from("devices")
      .update({ last_seen: new Date() })
      .eq("id", deviceID);
    if (error) {
      console.error(`Failed to update device last seen: ${error.message}`);
    }

    const isClientOnline = clients.has(clientID);
    if (!isClientOnline) {
      devices.delete(deviceID);
      return;
    }

    const clientWs = clients.get(clientID);

    clientWs.send(
      JSON.stringify({
        type: "device_status",
        payload: {
          status: "offline",
          id: deviceID,
          last_seen: new Date(),
        },
      }),
    );
    devices.delete(deviceID);
  }
};

export default handleClose;
