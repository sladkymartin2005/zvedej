// Limit platí i při přenosu po částech, ještě před parsováním JSON.
export async function readBytes(body: Request | Response, limit: number): Promise<Uint8Array> {
  const size = Number(body.headers.get('content-length'));
  if (!Number.isSafeInteger(size) || size < 0 || size > limit) {
    await body.body?.cancel();
    throw new RangeError('size');
  }
  const reader = body.body?.getReader();
  if (!reader) throw new Error('empty');
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > limit) {
        await reader.cancel();
        throw new RangeError('size');
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const result = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return result;
}

export async function readObject(req: Request, limit: number): Promise<Record<string, unknown>> {
  const raw = await readBytes(req, limit);
  const data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(raw));
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('bad object');
  return data;
}

export const privateHeaders = {
  'content-type': 'application/json',
  'cache-control': 'private, no-store',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
};
