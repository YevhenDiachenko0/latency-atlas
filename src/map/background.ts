// Work for a second thread, so that the map keeps moving meanwhile.

type Answer<Result> = { result: Result } | { error: string };

/** The code of the thread. Large arrays in the result move to the page without a copy. */
const threadFor = (work: string): string => `onmessage = async ({ data }) => {
  try {
    const result = await (${work})(data);
    const arrays = Object.values(result).filter((value) => ArrayBuffer.isView(value));
    postMessage({ result }, arrays.map((array) => array.buffer));
  } catch (error) {
    postMessage({ error: String(error) });
  }
}`;

/** Runs `work` in a second thread. It's the text of a function, so nothing in it may come from outside. A thread that doesn't answer within `longest` ms has failed. */
export async function inBackground<Result>(work: string, data: unknown, longest = 8000): Promise<Result> {
  const address = URL.createObjectURL(new Blob([threadFor(work)], { type: 'text/javascript' }));
  const thread = new Worker(address);
  try {
    const answer = await new Promise<Answer<Result>>((done, failed) => {
      thread.onmessage = ({ data }: MessageEvent<Answer<Result>>) => done(data);
      thread.onerror = failed;
      setTimeout(failed, longest, new Error('The second thread does not answer'));
      thread.postMessage(data);
    });
    if ('error' in answer) throw new Error(answer.error);
    return answer.result;
  } finally {
    thread.terminate();
    URL.revokeObjectURL(address);
  }
}
