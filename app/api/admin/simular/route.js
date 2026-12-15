// Simulação pelo facilitador: começa uma conversa nova numa escuta em teste, sem e-mail nem código.
// As conversas simuladas são apagadas quando o teste é validado.
import { db } from "@/lib/db";
import { novaChave, resumo } from "@/lib/cripto";
import { adminLogado } from "@/lib/admin";
import { organizacaoPorLink, gravarCookie, erro } from "@/lib/sessao";

export async function POST(req) {
  if (!(await adminLogado())) return erro("Entre de novo na área do facilitador.", 401);
  const { link } = await req.json().catch(() => ({}));
  const org = await organizacaoPorLink(link);
  if (!org) return erro("Escuta não encontrada.", 404);
  if (org.estado !== "rascunho") return erro("A simulação só funciona com a escuta em teste, para não misturar com respostas reais.");
  const chave = novaChave();
  const { error } = await db().from("sessoes").insert({ organizacao_id: org.id, hash_chave: resumo(chave) });
  if (error) return erro("Não foi possível começar a simulação.", 500);
  await gravarCookie(chave);
  return Response.json({ ok: true });
}
