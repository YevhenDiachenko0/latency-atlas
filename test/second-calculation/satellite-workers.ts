// Runs the simulation of the satellites on several cores. This file is also the program of each worker.
import os from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { type Chains, type Job, simulate } from './satellites.ts';

const MOST_WORKERS = 4;

if (!isMainThread) parentPort?.postMessage(simulate(workerData));

const run = (job: Job): Promise<Chains> =>
  new Promise((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: job });
    worker.once('message', resolve);
    worker.once('error', reject);
  });

/** The same result as simulate(), but each worker takes some of the moments. */
export async function simulateOnAllCores({ points, pairs, moments }: Job): Promise<Chains> {
  const share = Math.ceil(moments.length / Math.min(MOST_WORKERS, os.availableParallelism()));
  const jobs: Promise<Chains>[] = [];
  for (let from = 0; from < moments.length; from += share) {
    jobs.push(run({ points, pairs, moments: moments.slice(from, from + share) }));
  }
  const values = moments.length * pairs.length * 2;
  const all: Chains = { km: new Float64Array(values), satellites: new Uint8Array(values) };
  let start = 0;
  for (const chains of await Promise.all(jobs)) {
    all.km.set(chains.km, start);
    all.satellites.set(chains.satellites, start);
    start += chains.km.length;
  }
  return all;
}
