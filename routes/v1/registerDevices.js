import supabase from "../../lib/supabase.js";

export default async function registerDevices(req, res, wss) {
  const { user_id, device_key } = req.body;

  const { data: existedDevice, error: existedError } = await supabase
    .from("devices")
    .select("*")
    .eq("user_id", user_id)
    .eq("device_key", device_key);

  if (existedError) {
    return res
      .json({ success: false, error: "Something went wrong" })
      .status(400);
  }
  if (existedDevice.length > 0) {
    return res.json({ success: true, data: existedDevice[0] }).status(200);
  }

  const { data, error } = await supabase
    .from("devices")
    .insert({
      user_id,
      device_key,
      name: `Device_${Math.floor(Math.random() * 1000)}`,
    })
    .select("*")
    .single();

  if (error) {
    console.log(error);
    return res.json({ error: error.message }).status(500);
  }

  wss.clients.forEach((client) => {
    if (client.type === "client" && client.user.id === user_id) {
      client.send(
        JSON.stringify({
          type: "new_device",
          payload: data,
        }),
      );
    }
  });

  return res.json({ success: true, data: data }).status(201);
}
