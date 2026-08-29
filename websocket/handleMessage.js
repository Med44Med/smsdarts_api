import sendSingle from "../utlis/sendSingle.js";
import sendBulk from "../utlis/sendBulk.js";
import responseSingle from "../utlis/responseSingle.js";
import receivedSingle from "../utlis/receivedSingle.js";
import resendSingle from "../utlis/resendSingle.js";
import deviceStatusInterval from "../utlis/deviceStatusInterval.js";

const handleMessage = async ({ role, rawMessage, ws, clients, devices }) => {
  const JSONmessage = JSON.parse(rawMessage);
console.log("anyMessage :",JSONmessage);

  if (role === "client") {
    switch (JSONmessage.type) {
      case "send_sms": {
        sendSingle({ payload: JSONmessage.payload, ws, devices });
        break;
      }
      case "resend_sms": {
        resendSingle({ payload: JSONmessage.payload, ws, devices });
        break;
      }
      case "send_bulk_sms": {
        sendBulk({ payload: JSONmessage.payload, ws, devices });
        break;
      }
      default:
        break;
    }
  } else if (role === "device") {
    switch (JSONmessage.type) {
      case "sms_response": {
        responseSingle({ payload: JSONmessage.payload, ws, clients });
        break;
      }

      case "received_sms": {
        receivedSingle({ payload: JSONmessage.payload, ws, clients });
        break;
      }

      case "device_status_interval": {
        deviceStatusInterval({ payload: JSONmessage.payload, ws, clients });
        break;
      }

      default:
        break;
    }
  }
};

export default handleMessage;
