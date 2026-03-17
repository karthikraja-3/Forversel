import { io } from "socket.io-client";

let socket = null;
let connectedToken = "";

const apiBase = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
const socketBase = apiBase.replace(/\/api\/?$/, "");

export const connectSocket = (token) => {
  if (!token) return null;
  if (socket && connectedToken === token) return socket;
  if (socket) socket.disconnect();

  socket = io(socketBase, {
    auth: { token },
    transports: ["websocket", "polling"],
  });
  connectedToken = token;
  return socket;
};

export const getSocket = () => socket;

export const disconnectSocket = () => {
  if (socket) socket.disconnect();
  socket = null;
  connectedToken = "";
};

