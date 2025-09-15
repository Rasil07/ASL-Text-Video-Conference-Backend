import Room, { RoomDetails } from "../webRTC/room";
import { rooms } from "../webRTC/runtimeData";
import { v4 as uuidv4 } from "uuid";
import { Room as RoomSchema } from "../models/room";

import { SOCKET_EVENTS } from "../config";

import Peer from "../webRTC/peer";
import { ca } from "zod/v4/locales/index.cjs";

/**
 * _id: string;
  title: string;
  description?: string;
  host: string;
  code: string;
  status: RoomStatus;
  startedAt?: Date;
  endedAt?: Date;
  options: {
    maxParticipants: number;
  };
  createdAt: Date;
  updatedAt: Date;

  participantCount?: number; 
 */

class RoomService {
  private model = RoomSchema;

  // Only expose JSON-serializable metadata to avoid circular refs
  private toPublicSummary(room: any, code: string) {
    return {
      code,
      participantCount:
        room?.peers && typeof room.peers?.size === "number"
          ? room.peers.size
          : Array.isArray(room?.peers)
          ? room.peers.length
          : null,
      ...room.roomDetail,
    };
  }

  list() {
    return Array.from(rooms.entries()).map(([code, room]) =>
      this.toPublicSummary(room, code)
    );
  }

  generateRoomCode(): string {
    // 7-char alphanumeric code from UUID, ensure it's unique within `rooms`
    let code: string;
    do {
      code = uuidv4().replace(/-/g, "").slice(0, 7).toUpperCase();
    } while (rooms.has(code));
    return code;
  }
  async create(roomDetails, webRtcDetails) {
    try {
      const code = this.generateRoomCode();

      console.log("Generated room code:", code);

      const details = {
        code,
        title: roomDetails.title || "Untitled Meeting",
        description: roomDetails.description || "",
        options: {
          maxParticipants: roomDetails.maxParticipants || 20,
        },
        startedAt: new Date(),
        status: "ongoing",
        host: webRtcDetails.socket.decoded?.user?.id,
      };

      console.log("Creating room with details:", details);
      rooms.set(
        code,
        new Room(
          {
            ...details,
            hostName: webRtcDetails.socket.decoded?.user?.name || "Host",
            hostEmail: webRtcDetails.socket.decoded?.user?.email || "",
          } as RoomDetails,
          webRtcDetails
        )
      );

      const newRoom = await this.model.create(details);

      return { success: true, room: newRoom };
    } catch (error) {
      console.error("Room creation failed:", error);
      return { success: false, message: "Room creation failed" };
    }
  }

  async join(data, socket) {
    try {
      const room = rooms.get(data.code);
      if (!room) {
        return { success: false, statusCode: 404, message: "Room not found" };
      }
      // Check max participants
      if (room.peers.size >= room.roomDetail.options.maxParticipants) {
        return { success: false, statusCode: 400, message: "Room is full" };
      }

      const peerId = socket.id;
      room.addPeer(peerId, {
        socketId: peerId,
        userId: socket?.decoded?.user?.id,
        userName: socket?.decoded?.user?.name || "Guest",
        userEmail: socket?.decoded?.user?.email || "",
        producers: new Map(),
        consumers: new Map(),
        dataProducers: new Map(),
        dataConsumers: new Map(),
      });

      socket.join(data.code);

      socket.room = data.code;
      socket.to(data.code).emit(SOCKET_EVENTS.BROADCAST.PARTICIPANT_JOINED, {
        peerId: peerId,
        userName: data.userName || "Guest",
        userEmail: data.userEmail || "",
      });

      return {
        success: true,
        statusCode: 200,
        rtpCapabilities: room.getRtpCapabilities(),
        peers: Array.from((room.peers as Peer[]).values()).map((p) => ({
          peerId: p.socketId,
          name: p.userName,
          email: p.userEmail,
          userId: p.userId,
        })),
        message: "Joined room successfully",
      };
    } catch (error) {
      console.error("Joining room failed:", error);
      return { success: false, message: "Joining room failed" };
    }
  }

  async list_producers(data, socket) {
    try {
      const room = rooms.get(data.code);
      if (!room) {
        return { success: false, statusCode: 404, message: "Room not found" };
      }

      const producerList = room
        .getProducerListForPeer()
        .filter((peer) => peer.peerId !== socket.id);

      return { success: true, producers: producerList };
    } catch (error) {
      console.error("Fetching producers failed:", error);
      return { success: false, message: "Fetching producers failed" };
    }
  }

  set_rtpCapabilities(data, socket) {
    try {
      const room = rooms.get(data.code);
      if (!room) {
        return { success: false, statusCode: 404, message: "Room not found" };
      }

      const peer = room.peers.get(socket.id);
      if (!peer) {
        return { success: false, statusCode: 404, message: "Peer not found" };
      }

      peer.rtpCapabilities = data.rtpCapabilities;

      console.log(
        "Updated RTP capabilities for peer",
        room.peers.get(socket.id)
      );

      return { success: true, message: "RTP capabilities set successfully" };
    } catch (error) {
      console.error("Setting RTP capabilities failed:", error);
      return { success: false, message: "Setting RTP capabilities failed" };
    }
  }

  async createWebRtcTransport(data, socket) {
    try {
      const room = rooms.get(data.code);
      if (!room) {
        return { success: false, statusCode: 404, message: "Room not found" };
      }

      const transport = await room.createWebRtcTransport(socket.id);

      console.log("Created WebRTC transport for peer", transport);

      if (!transport) {
        return { success: false, message: "Transport creation failed" };
      }

      return {
        success: true,
        params: {
          id: transport.id,
          iceParameters: transport.iceParameters,
          iceCandidates: transport.iceCandidates,
          dtlsParameters: transport.dtlsParameters,
        },
      };
    } catch (error) {
      console.error("Creating WebRTC transport failed:", error);
      return { success: false, message: "Creating WebRTC transport failed" };
    }
  }

  async connectTransport(data, socket) {
    try {
      const room = rooms.get(socket.room);

      if (!rooms.get(socket.room)) {
        return { success: false, message: "Room not found" };
      }

      const res = await room.connectPeerTransport(
        socket.id,
        data.transportId,
        data.dtlsParameters
      );

      return { success: true, message: "Transport connected successfully" };
    } catch (error) {
      console.error("Connecting transport failed:", error);
      return { success: false, message: "Connecting transport failed" };
    }
  }

  async handleProduce(data, socket) {
    try {
      const room = rooms.get(socket.room);

      if (!room) {
        return { success: false, message: "Room not found" };
      }

      const producer = await room.produce(
        socket.id,
        data.transportId,
        data.rtpParameters,
        data.kind
      );

      console.log("Produced track for peer", producer);

      if (!producer) {
        return { success: false, message: "Producing failed" };
      }

      return { success: true, producerId: producer.id };
    } catch (error) {
      console.log("Error while producing", error);
      return { success: false, message: "Producing failed" };
    }
  }

  async consume(data, socket) {
    try {
      const room = rooms.get(socket.room);

      if (!room) {
        return { success: false, message: "Room not found" };
      }
      let params = await room.consume(
        socket.id,
        data.consumerTransportId,
        data.producerId,
        data.rtpCapabilities
      );

      console.log("Consumed track for peer", params);

      if (!params) {
        return { success: false, message: "Consuming failed" };
      }

      return { success: true, params };
    } catch (error) {
      console.error("Consuming failed:", error);
      return { success: false, message: "Consuming failed" };
    }
  }

  async handleDisconnect(socket) {
    try {
      const room = rooms.get(socket.room);
      if (!room) return;

      room.removePeer(socket.id);
      socket.to(socket.room).emit(SOCKET_EVENTS.ROOM.ON.PEER_LEFT, {
        peerId: socket.id,
      });
    } catch (error) {}
  }
}

export default RoomService;
