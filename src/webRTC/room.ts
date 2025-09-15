import { RouterRtpCodecCapability } from "mediasoup/node/lib/rtpParametersTypes";
import { APP_CONFIG, SOCKET_EVENTS } from "../config";
import { Worker, Router, PeerDetails } from "./types";

import { IRoom } from "../models/room";

import WebSocketIO from "socket.io";
import Peer from "./peer";

/**PEER DETAILS
 * 
 *  userId: string;
   userName: string;
   userEmail: string;
   socketId: string;
   isHost: boolean;
   isMuted: boolean;
   isVideoEnabled: boolean;
   joinedAt: Date;
   rtpCapabilities?: RtpCapabilities;
   transports: Map<string, WebRtcTransport>;
   producers: Map<string, Producer>; // kind-keyed or track-id keyed
   consumers: Map<string, Consumer>; // producerId -> consumer
   dataProducers: Map<string, DataProducer>;
   dataConsumers: Map<string, DataConsumer>;
 */

export type RoomDetails = IRoom & {
  hostName: string;
  hostEmail: string;
  startedAt: Date;
};
class Room {
  roomDetail: RoomDetails;
  createdBy: string;
  createdAt: Date;
  router: Router;
  peers: Map<string, Peer>;
  worker: Worker;
  io: WebSocketIO.Server;

  constructor(
    roomDetail: RoomDetails,
    webRtcDetails: {
      worker: Worker;
      io: WebSocketIO.Server;
      socket: WebSocketIO.Socket;
    }
  ) {
    this.roomDetail = roomDetail;
    const { worker, io, socket } = webRtcDetails;
    this.createdBy = socket.decoded?.user?.id || "anonymous";
    this.createdAt = new Date();
    this.peers = new Map<string, Peer>();

    this.worker = worker;
    this.io = io;
    this.worker
      .createRouter({
        mediaCodecs: APP_CONFIG.mediasoup.router
          .mediaCodecs as RouterRtpCodecCapability[],
      })
      .then((router) => {
        this.router = router;
      });
  }

  addPeer(peer_id, peer) {
    this.peers.set(peer_id, new Peer(peer));
  }
  getRtpCapabilities() {
    return this.router.rtpCapabilities;
  }
  getProducerListForPeer() {
    const producerList = [...this.peers.values()].flatMap((peer) =>
      [...peer.producers.values()].map((producer) => ({
        producerId: producer.id,
        kind: producer.kind,
        userId: peer.userId,
        userName: peer.userName,
        userEmail: peer.userEmail,
        peerId: peer.socketId,
      }))
    );

    return producerList;
  }
  getPeers() {
    return this.peers;
  }

  broadCast(socket_id, event, data) {
    for (let otherID of Array.from(this.peers.keys()).filter(
      (id) => id !== socket_id
    )) {
      this.send(otherID, event, data);
    }
  }

  send(socket_id, event, data) {
    this.io.to(socket_id).emit(event, data);
  }

  async createWebRtcTransport(socket_id) {
    const { maxIncomingBitrate, initialAvailableOutgoingBitrate } =
      APP_CONFIG.mediasoup.webRtcTransport;

    const transport = await this.router.createWebRtcTransport({
      listenIps: APP_CONFIG.mediasoup.webRtcTransport.listenIps,
      enableUdp: true,
      enableTcp: true,
      preferUdp: true,
      initialAvailableOutgoingBitrate,
    });

    console.log("Created WebRTC transport", { transport });

    if (maxIncomingBitrate) {
      try {
        await transport.setMaxIncomingBitrate(maxIncomingBitrate);
      } catch (error) {
        console.error("Error setting max incoming bitrate:", error);
      }
    }

    transport.on(
      "dtlsstatechange",
      function (dtlsState) {
        if (dtlsState === "closed") {
          console.log("Transport close", {
            name: this.peers.get(socket_id).name,
          });
          transport.close();
        }
      }.bind(this)
    );

    transport.on("@close", () => {
      console.log("transport closed", {
        name: this.peers.get(socket_id).userName,
      });
    });

    console.log("Adding transport", { transportId: transport.id });

    this.peers.get(socket_id).addTransport(transport);

    return transport;
  }

  async connectPeerTransport(socket_id, transport_id, dtlsParameters) {
    if (!this.peers.has(socket_id)) return;

    return await this.peers
      .get(socket_id)
      .connectTransport(transport_id, dtlsParameters);
  }
  async produce(socket_id, producerTransportId, rtpParameters, kind) {
    // handle undefined errors
    return new Promise(
      async function (resolve, reject) {
        let producer = await this.peers
          .get(socket_id)
          .createProducer(producerTransportId, rtpParameters, kind);
        resolve(producer.id);

        console.log("Boradcasting new producer to other peers");
        this.broadCast(
          this.roomDetail.code,
          SOCKET_EVENTS.ROOM.ON.NEW_PRODUCER,
          [
            {
              producerId: producer.id,
              peerId: socket_id,
              kind: kind,
              userId: this.peers.get(socket_id).userId,
              userName: this.peers.get(socket_id).userName,
              userEmail: this.peers.get(socket_id).userEmail,
              // name: this.peers.get(socket_id).name,
            },
          ]
        );
      }.bind(this)
    );
  }

  async consume(
    socket_id,
    consumer_transport_id,
    producer_id,
    rtpCapabilities
  ) {
    console.log("CONSUME REQUEST ROOM CLASS", {
      socket_id,
      consumer_transport_id,
      producer_id,
      rtpCapabilities,
    });

    // handle nulls
    if (
      !this.router.canConsume({
        producerId: producer_id,
        rtpCapabilities,
      })
    ) {
      console.error("can not consume");
      return;
    }

    let { consumer, params } = await this.peers
      .get(socket_id)
      .createConsumer(consumer_transport_id, producer_id, rtpCapabilities);

    consumer.on(
      "producerclose",
      function () {
        console.log("Consumer closed due to producerclose event", {
          name: `${this.peers.get(socket_id).name}`,
          consumer_id: `${consumer.id}`,
        });
        this.peers.get(socket_id).removeConsumer(consumer.id);
        // tell client consumer is dead
        this.io.to(socket_id).emit("consumerClosed", {
          consumer_id: consumer.id,
        });
      }.bind(this)
    );

    return params;
  }

  removePeer(socket_id) {
    if (!this.peers.has(socket_id)) return;
    this.peers.get(socket_id).close();
    this.peers.delete(socket_id);
  }
}

export default Room;
