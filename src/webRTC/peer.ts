import {
  RtpCapabilities,
  WebRtcTransport,
  Producer,
  Consumer,
  DataProducer,
  DataConsumer,
} from "./types";

class Peer {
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

  constructor({ socketId, userId, userName, userEmail, isHost }) {
    this.socketId = socketId;
    this.userId = userId;
    this.userName = userName;
    this.userEmail = userEmail;
    this.isHost = isHost;
    this.isMuted = false;
    this.isVideoEnabled = true;
    this.transports = new Map();
    this.consumers = new Map();
    this.dataProducers = new Map();
    this.dataConsumers = new Map();
    this.joinedAt = new Date();
    this.producers = new Map();
  }

  addTransport(transport) {
    this.transports.set(transport.id, transport);
  }

  async connectTransport(transport_id, dtlsParameters) {
    if (!this.transports.has(transport_id)) return;

    console.log(
      "PEER CLASS: Connecting transport:",
      transport_id,
      dtlsParameters
    );
    await this.transports.get(transport_id).connect({
      dtlsParameters: dtlsParameters,
    });
  }

  async createProducer(producerTransportId, rtpParameters, kind) {
    //TODO handle null errors
    let producer = await this.transports.get(producerTransportId).produce({
      kind,
      rtpParameters,
    });

    this.producers.set(producer.id, producer);

    producer.on(
      "transportclose",
      function () {
        console.log("Producer transport close", {
          name: `${this.name}`,
          consumer_id: `${producer.id}`,
        });
        producer.close();
        this.producers.delete(producer.id);
      }.bind(this)
    );

    return producer;
  }

  async createConsumer(consumer_transport_id, producer_id, rtpCapabilities) {
    let consumerTransport = this.transports.get(consumer_transport_id);

    console.log({ consumerTransport });
    let consumer = null;
    try {
      consumer = await consumerTransport.consume({
        producerId: producer_id,
        rtpCapabilities,
        paused: false, //producer.kind === 'video',
      });
    } catch (error) {
      console.error("Consume failed", error);
      return;
    }

    if (consumer.type === "simulcast") {
      await consumer.setPreferredLayers({
        spatialLayer: 2,
        temporalLayer: 2,
      });
    }

    this.consumers.set(consumer.id, consumer);

    consumer.on(
      "transportclose",
      function () {
        console.log("Consumer transport close", {
          name: `${this.name}`,
          consumer_id: `${consumer.id}`,
        });
        this.consumers.delete(consumer.id);
      }.bind(this)
    );

    return {
      consumer,
      params: {
        producerId: producer_id,
        id: consumer.id,
        kind: consumer.kind,
        rtpParameters: consumer.rtpParameters,
        type: consumer.type,
        producerPaused: consumer.producerPaused,
      },
    };
  }

  close() {
    this.transports.forEach((transport) => transport.close());
  }
}

export default Peer;
