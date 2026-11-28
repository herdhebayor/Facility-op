import mongoose from "mongoose";
import dns from 'node:dns'


dns.setServers(['8.8.8.8','1.1.1.1'])
const MONGODB_URI = process.env.MONGODB_URI 

if (!MONGODB_URI) {
  throw new Error("Missing MONGODB_URI ");
}

// Reuse the connection across hot reloads / serverless invocations.
let cached = global._mongoose;
if (!cached) {
  cached = global._mongoose = { conn: null, promise: null };
}

export async function connectDB() {
  if (cached.conn) {
      ("Using cached MongoDB connection");
    return cached.conn;
  }

  if (!cached.promise) {
    cached.promise = mongoose
      .connect(MONGODB_URI, { bufferCommands: false })
      .then((m) => {
          ("Connected to MongoDB");
        return m;
      })
      .catch((error) => {
        cached.promise = null;
        throw new Error (error);
      });
  }

  cached.conn = await cached.promise;
  return cached.conn;
}
