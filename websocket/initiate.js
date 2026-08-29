import initiateClients from "../utlis/initiateClients.js";
import initiateDevices from "../utlis/initiateDevices.js";

const initiate = async ({ role, id, ws, clients, devices }) => {
  if (!role || (role !== "client" && role !== "device") || !id) {
    ws.close(1008, "Missing or Invalid role or id");
    return;
  }
  let result;
  if (role === "client") {
    result = await initiateClients({ id, ws, clients, devices });
  } else if (role === "device") {
    result = await initiateDevices({ id, ws, clients, devices });
  }
  return result;
};

export default initiate;
