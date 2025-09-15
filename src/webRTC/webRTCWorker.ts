import { APP_CONFIG } from "../config";
import { Worker, WorkerOptions } from "./types";

import * as mediasoup from "mediasoup";

import { workers, nextWorkerIndex, assignNextWorker } from "./runtimeData";

export const createWorkers = async () => {
  const numWorkers = APP_CONFIG.mediasoup.numWorkers || 1;

  console.log(`Starting ${numWorkers} mediasoup workers...`);

  for (let i = 0; i < numWorkers; i++) {
    const worker = await mediasoup.createWorker(
      APP_CONFIG.mediasoup.worker as WorkerOptions
    );

    worker.on("died", () => {
      console.error(
        "mediasoup worker died, exiting in 2 seconds... [pid:%d]",
        worker.pid
      );
      setTimeout(() => process.exit(1), 2000);
    });

    workers.push(worker);
  }
};

export const getMediasoupWorker = (): Worker => {
  const worker = workers[nextWorkerIndex];
  assignNextWorker(nextWorkerIndex);
  return worker;
};

export const getAllWorkers = (): Worker[] => {
  return workers;
};
