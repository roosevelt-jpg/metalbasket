import { connect } from "node:net";

export function redisCommand(args: string[], port = 6379): Promise<string> {
  return new Promise((resolve, reject) => {
    const socket = connect({ host: "127.0.0.1", port });
    const payload =
      `*${args.length}\r\n` + args.map((arg) => `$${Buffer.byteLength(arg)}\r\n${arg}\r\n`).join("");
    const chunks: Buffer[] = [];
    socket.on("data", (chunk) => chunks.push(chunk));
    socket.on("error", reject);
    socket.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    socket.write(payload);
    socket.end();
  });
}

export async function redisSetOnce(key: string, ttlSeconds: number): Promise<boolean> {
  const reply = await redisCommand(["SET", key, "1", "EX", String(ttlSeconds), "NX"]);
  return reply.startsWith("+OK");
}
