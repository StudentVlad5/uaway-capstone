import mongoose from "mongoose";

const ALLOWED_TEST_DB_PATTERN = /^uaway_test(_[a-z0-9_-]+)?$/i;

function getTestMongoUri() {
  const rawUri = (process.env.TEST_MONGODB_URI || "").trim();

  if (!rawUri) {
    throw new Error("Missing required environment variable: TEST_MONGODB_URI");
  }

  if (process.env.NODE_ENV !== "test") {
    throw new Error(
      `Refusing to run integration tests when NODE_ENV="${process.env.NODE_ENV}" (expected "test")`,
    );
  }

  const parsed = new URL(rawUri);
  const dbName = parsed.pathname.replace(/^\/+/, "");

  if (!ALLOWED_TEST_DB_PATTERN.test(dbName)) {
    throw new Error(
      `Unsafe test database name "${dbName}". Expected "uaway_test" or "uaway_test_<suffix>"`,
    );
  }

  return { uri: rawUri, dbName };
}

export async function connectTestDatabase() {
  const { uri, dbName } = getTestMongoUri();

  if (mongoose.connection.readyState === 1) {
    if (mongoose.connection.name !== dbName) {
      throw new Error(
        `Connected DB "${mongoose.connection.name}" does not match test DB "${dbName}"`,
      );
    }
    return mongoose.connection;
  }

  await mongoose.connect(uri);
  return mongoose.connection;
}

export async function clearTestDatabase() {
  if (process.env.NODE_ENV !== "test") {
    throw new Error("clearTestDatabase() can only run when NODE_ENV=test");
  }

  const dbName = mongoose.connection.name;
  if (!ALLOWED_TEST_DB_PATTERN.test(dbName)) {
    throw new Error(`Refusing to clear non-test database: "${dbName}"`);
  }

  const collections = await mongoose.connection.db.collections();
  await Promise.all(collections.map((col) => col.deleteMany({})));
}

export async function disconnectTestDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

export async function disconnectAndDropTestDatabase() {
  if (mongoose.connection.readyState === 0) return;

  if (process.env.NODE_ENV !== "test") {
    throw new Error(
      "disconnectAndDropTestDatabase() can only run when NODE_ENV=test",
    );
  }

  const dbName = mongoose.connection.name;
  if (!ALLOWED_TEST_DB_PATTERN.test(dbName)) {
    throw new Error(`Refusing to drop non-test database: "${dbName}"`);
  }

  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}
