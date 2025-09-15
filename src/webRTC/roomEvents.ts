import { ca } from "zod/v4/locales/index.cjs";
import { SOCKET_EVENTS } from "../config";

import RoomService from "../services/room.service";

import { getMediasoupWorker } from "./webRTCWorker";

export const registerRoomEvents = (io, socket) => {
  socket.on(SOCKET_EVENTS.ROOM.CREATE, async (data, callback) => {
    console.log("Create room request received:", data);

    const roomService = new RoomService();

    const worker = getMediasoupWorker();

    const res = await roomService.create(data, { socket, worker, io });

    io.emit(SOCKET_EVENTS.BROADCAST.ROOM_CREATED, res.room);

    // Create room logic here
    callback(res);
  });

  socket.on(SOCKET_EVENTS.ROOM.JOIN, async (data, callback) => {
    console.log("Join room request received:", data);

    // Join room logic here
    const roomService = new RoomService();
    const res = await roomService.join(data, socket);

    if (res.success) {
      io.emit(SOCKET_EVENTS.BROADCAST.PARTICIPANT_JOINED, {
        peerId: socket.id,
        name: socket.decoded.user.name || "Guest",
        email: socket.decoded.user.email || "",
        code: data.code,
      });
    }
    callback(res);
  });

  socket.on(
    SOCKET_EVENTS.MEDIA.SET_RTP_CAPABILITIES,
    async (data, callback) => {
      console.log("Set RTP capabilities request received:", data);

      const roomService = new RoomService();

      const res = await roomService.set_rtpCapabilities(data, socket);
      callback(res);
    }
  );
  socket.on(SOCKET_EVENTS.ROOM.LEAVE, async (data, callback) => {
    console.log("Leave room request received:", data);

    // Leave room logic here
    callback({ status: "error", message: "Leaving room is disabled" });
  });

  socket.on(SOCKET_EVENTS.ROOM.LIST, async (data, callback) => {
    console.log("List room request received:", data);

    const roomService = new RoomService();

    const roomList = roomService.list();
    callback({ status: "success", rooms: roomList });
  });

  socket.on(SOCKET_EVENTS.ROOM.GET_PRODUCERS, async (data, callback) => {
    console.log("List producers request received:", data);

    const roomService = new RoomService();

    const res = await roomService.list_producers(data, socket);
    callback(res);
  });

  socket.on(
    SOCKET_EVENTS.MEDIA.CREATE_WEBRTC_TRANSPORT,
    async (data, callback) => {
      console.log("Create WebRTC transport request received:", data);
      // Create WebRTC transport logic here
      const roomService = new RoomService();

      const res = await roomService.createWebRtcTransport(data, socket);

      console.log("WebRTC transport created response:", res);
      callback(res);
    }
  );

  socket.on(SOCKET_EVENTS.MEDIA.CONNECT_TRANSPORT, async (data, callback) => {
    console.log("Produce request received:", data);
    const roomService = new RoomService();

    const res = await roomService.connectTransport(data, socket);

    callback(res);
  });

  socket.on(SOCKET_EVENTS.MEDIA.PRODUCE, async (data, callback) => {
    console.log("Media producing:", data);
    const roomService = new RoomService();

    const res = await roomService.handleProduce(data, socket);

    callback(res);
  });

  socket.on(SOCKET_EVENTS.MEDIA.CONSUME, async (data, callback) => {
    console.log("Media consuming:", data);
    const roomService = new RoomService();

    const res = await roomService.consume(data, socket);

    callback(res);
  });

  socket.on("disconnecting", () => {
    console.log("User disconnecting from room", socket.id);

    const roomService = new RoomService();
    roomService.handleDisconnect(socket);
  });
};
