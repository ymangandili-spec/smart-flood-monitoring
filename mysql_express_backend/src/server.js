require("dotenv").config();
const http = require("http");
const { Server } = require("socket.io");
const app = require("./app");
const env = require("./config/env");
const realtimeService = require("./services/realtime.service");
const deviceStatusService = require("./services/device-status.service");

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: true,
    credentials: true,
  },
});

realtimeService.setIo(io);

io.on("connection", (socket) => {
  socket.emit("connection_ready", { connected: true });
});

deviceStatusService.startOfflineChecker();

server.listen(env.port, "0.0.0.0", () => {
  console.log(`Smart Flood Monitoring API listening on port ${env.port}`);
});
