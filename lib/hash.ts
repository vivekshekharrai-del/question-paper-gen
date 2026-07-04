import { createHash } from "crypto";

export function hashQuestion(text: string): string {
  const normalised = text.toLowerCase().replace(/[^a-z0-9]/g, "").trim();
  return createHash("md5").update(normalised).digest("hex");
}
