// Runs a module of this folder in a thread of its own and returns the message that it sends back.
// Several threads share long work. A new thread also reads all data again, so it knows a links.json that was just written.
import { Worker } from 'node:worker_threads';

export function inThread<Answer>(module: string, task: unknown): Promise<Answer> {
  return new Promise((resolve, reject) => {
    const thread = new Worker(new URL(module, import.meta.url), { workerData: task });
    thread.once('message', resolve);
    thread.once('error', reject);
  });
}
