import { Worker } from "./types";

export let workers: Worker[] = [];
export let nextWorkerIndex = 0;
export let rooms = new Map(); // Map of room_id to Room instances

export const assignNextWorker = (index: number): number => {
  return (index + 1) % workers.length;
};
