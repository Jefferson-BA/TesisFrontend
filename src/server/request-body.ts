export class BodyError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
  }
}
/** Enforce the limit while streaming, including requests without Content-Length. */
export async function readBody(
  request: Request,
  limit = 256 * 1024,
): Promise<ArrayBuffer> {
  if (Number(request.headers.get('content-length')) > limit)
    throw new BodyError('Solicitud demasiado grande', 413);
  const reader = request.body?.getReader();
  if (!reader) return new ArrayBuffer(0);
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > limit) {
        await reader.cancel();
        throw new BodyError('Solicitud demasiado grande', 413);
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
    offset += chunk.length;
  }
  return result.buffer;
}
