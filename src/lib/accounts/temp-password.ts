// Temporary passwords the owner hands to a new member. Runs in the browser and on the server.

// No look-alike characters (0/O, 1/l/I), so it can be read out or typed from a phone.
const ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const GROUPS = 4;
const GROUP_LEN = 4;

/** e.g. "Kp7x-m3Rq-Zt9a-Hn4e": 16 random characters (about 92 bits) in dash-separated groups. */
export function generateTempPassword(): string {
  const out: string[] = [];
  // Rejection sampling keeps every character equally likely.
  const limit = 256 - (256 % ALPHABET.length);
  while (out.length < GROUPS * GROUP_LEN) {
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    for (const b of bytes) {
      if (b < limit && out.length < GROUPS * GROUP_LEN) out.push(ALPHABET[b % ALPHABET.length]);
    }
  }
  return Array.from({ length: GROUPS }, (_, i) => out.slice(i * GROUP_LEN, (i + 1) * GROUP_LEN).join("")).join("-");
}
