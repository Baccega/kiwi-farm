import "server-only";

export async function readRequestBody(request: Request, limit: number) {
  const reader = request.body?.getReader();
  if (!reader) return "";
  try {
    let length = 0;
    const decoder = new TextDecoder();
    let body = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return body + decoder.decode();
      length += value.byteLength;
      if (length > limit) {
        await reader.cancel();
        return null;
      }
      body += decoder.decode(value, { stream: true });
    }
  } finally {
    reader.releaseLock();
  }
}
