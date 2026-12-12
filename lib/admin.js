// Acesso do Tércio às páginas de administração, por senha guardada na Netlify (ADMIN_SENHA).
import { createHash, timingSafeEqual } from "node:crypto";

export async function senhaAdminOk(senha) {
  const certa = process.env.ADMIN_SENHA || "";
  if (certa.length < 16 || typeof senha !== "string") return false;
  const a = createHash("sha256").update(senha).digest();
  const b = createHash("sha256").update(certa).digest();
  const ok = timingSafeEqual(a, b);
  if (!ok) await new Promise((r) => setTimeout(r, 1500)); // atrasa tentativas erradas
  return ok;
}
