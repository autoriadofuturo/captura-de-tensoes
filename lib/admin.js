// Acesso do Tércio às páginas de administração.
// Entrada: senha (ADMIN_SENHA) + código de 6 dígitos do app autenticador (ADMIN_TOTP_SEGREDO), quando configurado.
// Depois de entrar, um cookie assinado vale por 8 horas.
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE = "admin_sessao";
const DURACAO = 8 * 3600;

function igual(a, b) {
  const x = createHash("sha256").update(String(a)).digest();
  const y = createHash("sha256").update(String(b)).digest();
  return timingSafeEqual(x, y);
}
const atraso = () => new Promise((r) => setTimeout(r, 1500));

export function segundoFatorAtivo() {
  return Boolean(process.env.ADMIN_TOTP_SEGREDO);
}

function base32(s) {
  const alfa = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const c of s.replace(/=+$/, "").replace(/\s/g, "").toUpperCase()) {
    const v = alfa.indexOf(c);
    if (v < 0) continue;
    bits += v.toString(2).padStart(5, "0");
  }
  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(bytes);
}

export function codigoTotp(segredo, passo) {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(passo));
  const h = createHmac("sha1", base32(segredo)).update(msg).digest();
  const o = h[h.length - 1] & 15;
  const n = ((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return String(n % 1e6).padStart(6, "0");
}

function totpOk(codigo) {
  const segredo = process.env.ADMIN_TOTP_SEGREDO;
  if (!segredo) return true;
  const c = String(codigo || "").replace(/\D/g, "");
  if (c.length !== 6) return false;
  const agora = Math.floor(Date.now() / 30000);
  return [-1, 0, 1].some((d) => igual(codigoTotp(segredo, agora + d), c));
}

function assinatura(exp) {
  const chave = `${process.env.ADMIN_SENHA}|${process.env.ADMIN_TOTP_SEGREDO || ""}`;
  return createHmac("sha256", chave).update(String(exp)).digest("hex");
}

export async function entrarAdmin(senha, codigo) {
  const certa = process.env.ADMIN_SENHA || "";
  if (certa.length < 16 || typeof senha !== "string" || !igual(senha, certa) || !totpOk(codigo)) {
    await atraso();
    return false;
  }
  const exp = Math.floor(Date.now() / 1000) + DURACAO;
  (await cookies()).set(COOKIE, `${exp}.${assinatura(exp)}`, { httpOnly: true, secure: true, sameSite: "strict", path: "/", maxAge: DURACAO });
  return true;
}

export async function adminLogado() {
  const v = (await cookies()).get(COOKIE)?.value || "";
  const [exp, sig] = v.split(".");
  if (!exp || !sig || Number(exp) < Date.now() / 1000 || !process.env.ADMIN_SENHA) return false;
  return igual(sig, assinatura(exp));
}

export async function sairAdmin() {
  (await cookies()).delete(COOKIE);
}
