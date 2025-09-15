import os from "os";
import dotenv from "dotenv";

dotenv.config();

export const APP_CONFIG = {
  port: process.env.PORT,
  dbUrl: process.env.MONGO_URI,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN,
  db_32_string: process.env.SOME_32BYTE_BASE64_STRING,
  db_64_string: process.env.SOME_64BYTE_BASE64_STRING,
  rtc_min_port: process.env.RTC_MIN_PORT,
  rtc_max_port: process.env.RTC_MAX_PORT,

  mediasoup: {
    numWorkers: os.cpus().length,
    worker: {
      logLevel: "warn",
      logTags: [
        "info",
        "ice",
        "dtls",
        "rtp",
        "srtp",
        "rtcp",
        // 'rtx',
        // 'bwe',
        // 'score',
        // 'simulcast',
        // 'svc'
      ],
      rtcMinPort: process.env.RTC_MIN_PORT
        ? Number(process.env.RTC_MIN_PORT)
        : 10000,
      rtcMaxPort: process.env.RTC_MAX_PORT
        ? Number(process.env.RTC_MAX_PORT)
        : 10100,
    },
    router: {
      mediaCodecs: [
        {
          kind: "audio",
          mimeType: "audio/opus",
          clockRate: 48000,
          channels: 2,
        },
        {
          kind: "video",
          mimeType: "video/VP8",
          clockRate: 90000,
          parameters: {
            "x-google-start-bitrate": 1000,
          },
        },
        {
          kind: "video",
          mimeType: "video/VP9",
          clockRate: 90000,
          parameters: {
            "x-google-start-bitrate": 1000,
          },
        },
        {
          kind: "video",
          mimeType: "video/H264",
          clockRate: 90000,
          parameters: {
            "packetization-mode": 1,
            "profile-level-id": "4d0032",
            "level-asymmetry-allowed": 1,
            "x-google-start-bitrate": 1000,
          },
        },
      ],
    },
    webRtcTransport: {
      listenIps: [{ ip: "0.0.0.0", announcedIp: process.env.ANNOUNCED_IP }],
      initialAvailableOutgoingBitrate: 1000000,
      maxIncomingBitrate: 1500000,
      enableUdp: true,
      enableTcp: true,
      preferUdp: true,
    },
  },
};

export * from "./socket_events";
