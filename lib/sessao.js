import { cookies } from "next/headers";
import { db } from "./db";
import { resumo } from "./cripto";

export const COOKIE = "chave_retomada";

export async function chaveDoPedido(corpo) {
  if (corpo?.chave) return corpo.chave;
  const c = await cookies();
  return c.get(COOKIE)?.value || null;
}

export async function gravarCookie(chave) {
  const c = await cookies();
  c.set(COOKIE, chave, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 60 });
}

export async function buscarSessao(chave) {
  if (!chave) return null;
  const { data } = await db().from("sessoes").select("*").eq("hash_chave", resumo(chave)).maybeSingle();
  return data;
}

export async function organizacaoPorLink(link) {
  const { data } = await db().from("organizacoes").select("id,nome,prazo,estado,modelo,contexto,uso,acesso").eq("link", link).maybeSingle();
  return data;
}

export function erro(mensagem, status = 400) {
  return Response.json({ erro: mensagem }, { status });
}
