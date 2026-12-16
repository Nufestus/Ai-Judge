import "dotenv/config";

const portValue = process.env.PORT ?? "4000";
const port = Number(portValue);

if (!/^\d+$/.test(portValue) || !Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be an integer between 1 and 65535.");
}

const host = process.env.HOST ?? "127.0.0.1";

if (!host.trim()) {
  throw new Error("HOST must not be empty.");
}

const clientOrigin = process.env.CLIENT_ORIGIN ?? "http://localhost:3000";
const clientUrl = new URL(clientOrigin);

if (!["http:", "https:"].includes(clientUrl.protocol) || clientUrl.origin !== clientOrigin) {
  throw new Error("CLIENT_ORIGIN must be an HTTP(S) origin, such as http://localhost:3000.");
}

export const config = { host, port, clientOrigin };
