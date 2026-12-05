import { createHash } from "node:crypto";

/**
 * The one account allowed to manage users: ADMIN_EMAIL when set. Without it, the built-in owner, kept only as a SHA-256 of the
 * lower-cased address so the public repo never shows it. Set ADMIN_EMAIL in Vercel to move or rename the admin.
 */
const FALLBACK_ADMIN_SHA256 = "4a3ef68de3414b34c5b45ae35c6355c8065e4e61ed58e7d26a4b96a6bee6ade1";
let warned = false;
const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

export const isAdminEmail = (email?: string | null, env: string | undefined = process.env.ADMIN_EMAIL) => {
  if (!email) return false;
  const e = email.trim().toLowerCase();
  const set = env?.trim().toLowerCase();
  if (set) return e === set;
  if (!warned) { warned = true; console.warn("[admin] ADMIN_EMAIL is not set; using the built-in owner. Set ADMIN_EMAIL in the environment."); }
  return sha256(e) === FALLBACK_ADMIN_SHA256;
};

