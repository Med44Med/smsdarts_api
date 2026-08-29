import express from "express";
import { WebSocketServer } from "ws";
import path from "path";
import dotenv from "dotenv";
import http from "http";
import { fileURLToPath } from "url";
import cors from "cors";
import jwt from "jsonwebtoken";

//lib
import supabase from "./lib/supabase.js";

//websocket handlers
import initiate from "./websocket/initiate.js";
import handleMessage from "./websocket/handleMessage.js";
import handleClose from "./websocket/handleClose.js";

//middlewares
import apiKeyAuth from "./middlewares/auth.js";
//routes
import mainRouter from "./routes/main/main.js";
import send from "./routes/v1/send.js";
import sendBulk from "./routes/v1/sendBulk.js";
import registerDevices from "./routes/v1/registerDevices.js";
import webSocketToken from "./routes/v1/webSocketToken.js";
import getPlans from "./routes/v1/getPlans.js";
import deleteAccount from "./routes/v1/deleteAccount.js";
import createSessionToken from "./routes/v1/createSessionToken.js";

dotenv.config();

const PORT = process.env.PORT || 8000;

const app = express();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const allowedOrigins = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  `http://192.168.1.${process.env.DEV_APP_IP}:5173`,
  "https://app.smsdarts.com",
  "https://smsdarts-app.onrender.com"
];

const originCallback = (origin, callback) => {
  if (!origin || allowedOrigins.includes(origin)) {
    callback(null, true);
  } else {
    callback(new Error(`Origin ${origin} not allowed by CORS`));
  }
};

app.use(
  cors({
    origin: originCallback,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);

app.use(express.json());
app.use(express.static(path.join(__dirname, "routes/main")));

// Create HTTP server
const server = http.createServer(app);

// Attach WebSocket to the same server
const wss = new WebSocketServer({ server });

const clients = new Map();
const devices = new Map();

const interval = setInterval(() => {
  console.log(Array.from(wss.clients).length);
  wss.clients.forEach((ws) => {
    if (ws.isAlive === false) {
      console.log("Terminating dead connection");
      return ws.terminate();
    }

    ws.isAlive = false;
    ws.ping();
  });
}, process.env.HEARTBEAT_INTERVAL);

wss.on("close", () => {
  clearInterval(interval);
});
wss.on("terminate", () => {
  clearInterval(interval);
});

wss.on("connection", async (ws, req) => {
  ws.isAlive = true;
  const url = new URL(req.url, `http://${req.headers.host}`);
  const token = url.searchParams.get("token");
  if (!token) {
    ws.close(1008, "Token is required!");
    return;
  }
  const { id, role } = jwt.decode(token, process.env.JWT_SECRET);

  const channel = await initiate({ role, id, ws, clients, devices });

  if (!channel) {
    ws.close(1008, "Something went wrong!");
    return;
  }

  const { clientID, deviceID } = channel;

  ws.on("message", (msg,isBinary) => {
    const text = isBinary
    ? msg.toString("utf8")
    : msg.toString();
    
    console.log(text);
    
    handleMessage({
      role,
      clientID,
      deviceID,
      rawMessage: text,
      ws,
      clients,
      devices,
    });
  });
  ws.on("pong", () => {
    ws.isAlive = true;
    ws.lastSeen = new Date();
  });

  ws.on("close", () => {
    handleClose({ role, clientID, deviceID, ws, clients, devices });
  });

  ws.on("error", console.error);
});

// Normal HTTP route

app.get(
  "/",
  (req, res, next) => {
    express.static(path.join(__dirname, "routes/main"));
    next();
  },
  (req, res) => {
    mainRouter(req, res);
  },
);

app.get("/download", async (req, res) => {
  const { user_id } = req.query;
  const { error } = await supabase
    .from("logs")
    .insert({ type: "download", user_id });
  if (error) {
    return res.status(500).send("Something went wrong!");
  }
  const filePath = path.join(__dirname, "assets/smsdarts.apk");
  const customFileName = "SMSDarts.apk";
  res.download(filePath, customFileName, (err) => {
    if (err) {
      res.status(500).send("Could not download the file.");
    }
  });
});

app.get("/test", apiKeyAuth, (req, res) => {
  const user = req?.user;
  res.json(user).status(200);
});
// app.get("/generate-api-key", async (req, res) => {
//   const id = req.headers["authorization"].split(" ")[1];
//   if (!id) {
//     return res.json({ error: "ID is required" }).status(400);
//   }
//   const apiKey = crypto.randomBytes(32).toString("base64");
//   const { error } = await supabase
//     .from("profiles")
//     .update({ api_key: apiKey })
//     .eq("id", id)
//     .select("*");
//   if (error) {
//     return res.json({ error: error.message }).status(500);
//   }
//   res.json({ message: "API key generated", key: apiKey }).status(200);
// });
// app.get("/register-phone-number", async (req, res) => {
//   const { id, phoneNumber } = req.query;
//   if (!id) {
//     return res.json({ error: "ID is required" }).status(400);
//   }
//   const { data, error } = await supabase
//     .from("channels")
//     .select("*")
//     .eq("id", id)
//     .single();
//   if (error) {
//     return res.json({ error: error.message }).status(500);
//   }
//   if (!data) {
//     return res.json({ error: "ID not found" }).status(404);
//   }
// });

app.post("/v1/auth/create-session", async (req, res) => {
  createSessionToken(req, res);
});
app.post("/v1/auth/register-device", async (req, res) => {
  registerDevices(req, res, wss);
});

app.post("/v1/auth/websocket-token", async (req, res) => {
  webSocketToken(req, res);
});
app.get("/v1/auth/get-plans/:id", async (req, res) => {
  getPlans(req, res);
});

app.delete("/v1/auth/delete-account", async (req, res) => {
  deleteAccount(req, res);
});

app.post(
  "/v1/send",
  cors({ origin: "*", headers: ["Content-Type", "Authorization"] }),
  apiKeyAuth,
  (req, res) => {
    send(req, res, wss);
  },
);
app.post(
  "/v1/send-bulk",
  cors({ origin: "*", headers: ["Content-Type", "Authorization"] }),
  apiKeyAuth,
  (req, res) => {
    sendBulk(req, res, wss);
  },
);

server.listen(PORT, () => {
  console.log("Server running on PORT:", PORT);
});
