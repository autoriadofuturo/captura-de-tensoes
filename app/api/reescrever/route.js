// A pessoa quer reescrever a resposta da pergunta X: apaga a resposta X e as perguntas que vieram depois dela.
// A conversa segue de novo a partir dali (as perguntas seguintes dependem da resposta).
import { db } from "@/lib/db";
import { chaveDoPedido, buscarSessao, erro } from "@/lib/sessao";

export async function POST(req) {
  const corpo = await req.json().catch(() => ({}));
  const ordem = Number(corpo.ordem);
  if (!Number.isInteger(ordem) || ordem < 1) return erro("Pergunta inválida.");
  const sessao = await buscarSessao(await chaveDoPedido(corpo));
  if (!sessao) return erro("Sessão não encontrada.", 401);
  if (sessao.estado === "concluida") return erro("Esta conversa já foi concluída.");

  const { data: alvo } = await db().from("turnos").select("ordem,resposta").eq("sessao_id", sessao.id).eq("ordem", ordem).maybeSingle();
  if (!alvo?.resposta) return erro("Essa pergunta ainda não tem resposta.");

  await db().from("turnos").delete().eq("sessao_id", sessao.id).gt("ordem", ordem);
  await db().from("turnos").update({ resposta: null, tem_cena: null, marcas: [] }).eq("sessao_id", sessao.id).eq("ordem", ordem);
  await db().from("sessoes").update({ perguntas: ordem }).eq("id", sessao.id);
  return Response.json({ ok: true, anterior: alvo.resposta });
}
