// The companion sends SSE connection/heartbeat comments independently of
// observations. Network chunks can contain parts of several UTF-8 messages.
export async function firstEvent(reader) {
  const decoder = new TextDecoder();
  const data = [];
  let buffer = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) throw Error("Event stream closed before a complete data event");
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop();
    for (const raw of lines) {
      const line = raw.replace(/\r$/, "");
      if (!line && data.length) return JSON.parse(data.join("\n"));
      if (line.startsWith("data:")) data.push(line.slice(5).trimStart());
    }
  }
}
