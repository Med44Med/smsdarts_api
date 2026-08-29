const deviceStatusInterval = async ({ payload, ws, clients }) => {
  const { client, id } = ws;
  const { signal_strength, battery_level, is_charging } = payload;
  const clientWs = clients.get(client);  
  if (!clientWs) return;
  clientWs.send(
    JSON.stringify({
      type: "device_status_interval",
      payload: {
        id,
        signal_strength,
        battery_level,
        is_charging,
      },
    }),
  ); 
};

export default deviceStatusInterval;
