const mongoose = require('mongoose');

let connectionPromise = null;

/**
 * Connect to MongoDB. Cached promise makes this safe to call on every
 * serverless request. Resolves gracefully (without throwing) when
 * MONGODB_URI is not configured, so `/api/health` and local scaffolding work.
 */
async function connectDB() {
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  if (connectionPromise) return connectionPromise;

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.warn('[db] MONGODB_URI is not set — skipping MongoDB connection.');
    return null;
  }

  connectionPromise = mongoose
    .connect(uri, { bufferCommands: false })
    .then((connection) => {
      console.log('[db] MongoDB connected');
      return connection;
    })
    .catch((error) => {
      connectionPromise = null;
      console.error('[db] MongoDB connection error:', error.message);
      throw error;
    });

  return connectionPromise;
}

module.exports = connectDB;
module.exports.default = connectDB;
