# ASL Text Video Conference Backend

Backend for a real-time video conferencing system tailored for ASL (American Sign Language) collaboration. It provides room management, WebRTC media routing, and Socket-based signaling.

## Overview
- Node.js TypeScript service for WebRTC signaling and room orchestration.
- In-memory runtime for active rooms plus persistent storage for room metadata.
- Socket-based flows for joining, transport negotiation, and producing/consuming media.

## Features
- Create and join rooms with short alphanumeric codes.
- Max participants per room (configurable).
- WebRTC transport creation and DTLS/ICE exchange.
- Media producers/consumers management.
- Participant join/leave broadcast events.
- Room metadata persisted to the database.

## Tech Stack
- Runtime: Node.js (TypeScript)
- Real-time signaling: Socket.io (sockets)
- WebRTC: Transports, producers, consumers (mediasoup-like flow)
- Persistence: MongoDB model (Room schema)
- Validation: Zod (for schemas/utilities)

## Project Structure (key)
- src/services/room.service.ts — RoomService for room lifecycle and signaling handlers.
- src/webRTC/room.ts — Room runtime entity and media helpers.
- src/webRTC/peer.ts — Peer runtime entity (tracks transports/producers/consumers).
- src/webRTC/runtimeData.ts — Global in-memory rooms registry (Map).
- src/models/room.ts — Database schema for persistent room metadata.
- src/config/index.ts — Configuration and socket event constants.

## Data Model (Room)
- _id: string
- title: string
- description?: string
- host: string
- code: string
- status: "ongoing" | "ended" | ...
- startedAt?: Date
- endedAt?: Date
- options: { maxParticipants: number }
- createdAt: Date
- updatedAt: Date
- Derived at runtime: participantCount

## Room Lifecycle and WebRTC Flow
1. Create room
   - Generate 7-char uppercase code.
   - Initialize runtime Room, persist metadata.
2. Join room
   - Validate code and capacity.
   - Add peer to room; broadcast participant joined.
3. Negotiate transports
   - set_rtpCapabilities(code, rtpCapabilities)
   - createWebRtcTransport(code)
   - connectTransport(transportId, dtlsParameters)
4. Media
   - produce(transportId, rtpParameters, kind) → returns producerId
   - list_producers(code) → other peers’ producer info
   - consume(consumerTransportId, producerId, rtpCapabilities)
5. Disconnect
   - Remove peer; broadcast peer left.

All service methods return structured results: { success, statusCode?, message?, data... }.

## Socket Events (broadcast examples)
- PARTICIPANT_JOINED: Notifies room peers when a user joins.
- PEER_LEFT: Notifies room peers when a user leaves.

Note: Event names are defined in config (SOCKET_EVENTS). Request/response event names depend on the socket controller that wires RoomService methods.

## API Contract (service methods)
- create(roomDetails, webRtcDetails)
- join({ code, userName?, userEmail? }, socket)
- list_producers({ code }, socket)
- set_rtpCapabilities({ code, rtpCapabilities }, socket)
- createWebRtcTransport({ code }, socket)
- connectTransport({ transportId, dtlsParameters }, socket)
- handleProduce({ transportId, rtpParameters, kind }, socket)
- consume({ consumerTransportId, producerId, rtpCapabilities }, socket)
- handleDisconnect(socket)

## Environment
Create a .env file (values may vary by deployment):
- PORT: Server port (e.g., 3000)
- MONGODB_URI: Mongo connection string
- NODE_ENV: development | production
- CORS_ORIGIN: Allowed origin(s)
- JWT_SECRET: If using JWT auth middleware for sockets (socket.decoded.user)

## Setup
- Prerequisites: Node.js 18+, MongoDB
- Install: npm install
- Development: npm run dev
- Build: npm run build
- Start: npm start

## Security and Limits
- Room capacity enforced via options.maxParticipants (default 20).
- Room codes are short-lived identifiers; do not treat as secrets.
- Ensure JWT validation on socket connection if user identity is required.

## Persistence vs Runtime
- Persistent: Room metadata (code, title, host, status, timestamps, options).
- Runtime (in-memory): Active rooms, peers, transports, producers, consumers.
- Restart clears runtime rooms; plan for state recovery if needed.

## Logging and Error Handling
- Errors are logged to stderr with contextual messages.
- Service methods return safe, serializable responses for clients.

## Testing
- Add unit tests for services and integration tests for socket flows.
- Recommended: mock WebRTC layer and DB for deterministic tests.

## Contributing
- Use TypeScript strict settings.
- Follow existing code style and lint rules.
- Include tests for new features.
- Keep runtime objects JSON-serializable when emitting over sockets.

## License
Specify a license in a LICENSE file at the project root.