// Local-development MongoDB starter (no system MongoDB install required).
//
//   npm run dev:mongo
//
// Starts an in-memory MongoDB on mongodb://127.0.0.1:27017/smart-waste-platform
// — the same URI Better Auth falls back to in src/lib/auth.ts when MONGODB_URI
// is unset. Data is ephemeral (lost when this process stops); for persistent
// data use a real local MongoDB or a MongoDB Atlas URI in MONGODB_URI.
// Keep this running alongside `npm run dev` while testing sign-up locally.
import { MongoMemoryServer } from "mongodb-memory-server";

const mongod = await MongoMemoryServer.create({
  instance: {
    port: 27017,
    dbName: "smart-waste-platform",
  },
});

console.log(`Dev MongoDB running at ${mongod.getUri()} (Ctrl+C to stop)`);

async function shutdown() {
  await mongod.stop();
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

// Keep the process alive.
setInterval(() => {}, 1 << 30);
