import mongoose from "mongoose";

const DEFAULT_TEST_URI =
  "mongodb://127.0.0.1:27017/uaway_test?replicaSet=rs0&directConnection=true";

function extractDbName(uri) {
  try {
    const parsed = new URL(uri);
    return parsed.pathname.replace(/^\//, "").split("?")[0];
  } catch {
    return "";
  }
}

export function getSafeTestMongoUri() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to run integration tests in production mode.");
  }

  const uri = process.env.TEST_MONGODB_URI || DEFAULT_TEST_URI;
  const dbName = extractDbName(uri);

  if (!dbName || !dbName.toLowerCase().includes("test")) {
    throw new Error(
      `Refusing to run integration tests against non-test database "${dbName || "unknown"}". ` +
        `TEST_MONGODB_URI database name must include "test".`,
    );
  }

  return uri;
}

export async function connectTestDatabase() {
  const uri = getSafeTestMongoUri();
  await mongoose.connect(uri);
  return mongoose.connection;
}

export async function disconnectAndDropTestDatabase() {
  const dbName = mongoose.connection?.name || "";

  if (!dbName.toLowerCase().includes("test")) {
    await mongoose.disconnect();
    throw new Error(
      `Refusing to drop non-test database "${dbName}". Disconnected safely.`,
    );
  }

  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}
