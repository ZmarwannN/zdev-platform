import "dotenv/config";

// Database tests create and delete rows. Refuse to run them anywhere but a
// local or CI database, so they can never touch production data.
const url = process.env.DATABASE_URL ?? "";
const host = (() => {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
})();
if (!["localhost", "127.0.0.1"].includes(host) && process.env.ALLOW_DB_TESTS !== "1") {
  throw new Error(`Refusing to run tests against ${host || "an unknown database"}. Use a local database.`);
}
