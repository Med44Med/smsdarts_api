import sendSingle from "./sendSingle.js";

const sendBulkSMS = async ({ payload, devices, ws }) => {
  const { user } = ws;
  const INTERVALL = user?.config?.time_interval * 1000 || 2000;
  for (const message of payload) {
    await sendSingle({ payload: message, ws, devices });
    await new Promise((resolve) => setTimeout(resolve, INTERVALL));
  }
};
export default sendBulkSMS;
