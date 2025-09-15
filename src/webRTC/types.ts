import type * as mediasoup from "mediasoup";

export type Worker = mediasoup.types.Worker;
export type WorkerOptions = mediasoup.types.WorkerSettings;
export type Router = mediasoup.types.Router;
export type WebRtcTransport = mediasoup.types.WebRtcTransport;
export type RtpCapabilities = mediasoup.types.RtpCapabilities;
export type RtpParameters = mediasoup.types.RtpParameters;
export type Producer = mediasoup.types.Producer;
export type Consumer = mediasoup.types.Consumer;
export type DataProducer = mediasoup.types.DataProducer;
export type DataConsumer = mediasoup.types.DataConsumer;

export type PeerDetails = {
  userId: string;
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
};

export type RoomDetail = {
  code: string;
  title: string;
  description?: string;
  createdBy: string;
  createdAt: Date;
  router: Router;
  peers: Map<string, PeerDetails>;
  status: "ongoing" | "ended" | "cancelled";
  hostName: string;
  hostEmail: string;
};
