import test from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";

const TEST_SECRET = "test-secret-for-token-version";

function isSessionVersionValid(decodedToken, dbUser) {
  if (!dbUser || dbUser.status !== "active") return false;
  const dbVersion = dbUser.tokenVersion ?? 0;
  const tokenVersion = decodedToken.tokenVersion ?? 0;
  return dbVersion === tokenVersion;
}

test("JWT payload carries tokenVersion and verifies cleanly", () => {
  const token = jwt.sign(
    { id: "507f1f77bcf86cd799439011", role: "user", tokenVersion: 2 },
    TEST_SECRET,
    { expiresIn: "1h" },
  );
  const decoded = jwt.verify(token, TEST_SECRET);

  assert.equal(decoded.tokenVersion, 2);
  assert.equal(decoded.role, "user");
});

test("matching tokenVersion keeps session valid", () => {
  assert.equal(
    isSessionVersionValid(
      { tokenVersion: 1 },
      { status: "active", tokenVersion: 1 },
    ),
    true,
  );
});

test("incremented tokenVersion invalidates old JWT immediately", () => {
  assert.equal(
    isSessionVersionValid(
      { tokenVersion: 0 },
      { status: "active", tokenVersion: 1 },
    ),
    false,
  );
});

test("legacy JWT without tokenVersion defaults to 0 and fails after bump", () => {
  assert.equal(
    isSessionVersionValid({}, { status: "active", tokenVersion: 0 }),
    true,
  );
  assert.equal(
    isSessionVersionValid({}, { status: "active", tokenVersion: 1 }),
    false,
  );
});

test("blocked user session is rejected even when tokenVersion matches", () => {
  assert.equal(
    isSessionVersionValid(
      { tokenVersion: 2 },
      { status: "blocked", tokenVersion: 2 },
    ),
    false,
  );
});
