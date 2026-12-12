// Depois de revisar as respostas, a pessoa conclui a conversa.
import { db, hoje } from "@/lib/db";
import { chaveDoPedido, buscarSessao, erro } from "@/lib/sessao";

export async function POST(req) {
  const corpo = await req.json().catch(() => ({}));
  const sessao = await buscarSessao(await chaveDoPedido(corpo));
  if (!sessao) return erro("Sessão não encontrada.", 401);
  if (sessao.estado === "concluida") return Response.json({ ok: true });
  const { data: turnos } = await db().from("turnos").select("territorio,resposta").eq("sessao_id", sessao.id).order("ordem");
  const fechou = (turnos || []).some((t) => t.territorio === "fortalezas" && t.resposta);
  const aberta = (turnos || []).some((t) => !t.resposta);
  if (!fechou || aberta) return erro("Responda a última pergunta antes de concluir.");
  await db().from("sessoes").update({ estado: "concluida", dia_conclusao: hoje() }).eq("id", sessao.id);
  return Response.json({ ok: true });
}
