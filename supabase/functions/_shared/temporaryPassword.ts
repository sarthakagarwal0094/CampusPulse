export function createTemporaryPassword() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%_-";
  const bytes = crypto.getRandomValues(new Uint8Array(28));
  return `Cp!7${Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("")}`;
}
