// Estado da conversa (GET/POST com chave) e escolha do lugar de onde a pessoa fala.
import { db } from "@/lib/db";
import { PRIMEIRA_PERGUNTA } from "@/lib/entrevista";
import { chaveDoPedido, buscarSessao, gravarCookie, organizacaoPorLink, erro } from "@/lib/sessao";

async function estado(sessao) {
  const { data: turnos } = await db()
    .from("turnos").select("ordem,pergunta,resposta,territorio").eq("sessao_id", sessao.id).order("ordem");
  return { estado: sessao.estado, recorte_escolhido: Boolean(sessao.recorte_id), turnos: turnos || [] };
}

// POST { link, chave? , recorte_id? }
export async function POST(req) {
  const corpo = await req.json().catch(() => ({}));
  const org = await organizacaoPorLink(corpo.link);
  if (!org) return erro("Escuta não encontrada.", 404);
  const { data: recortes } = await db()
    .from("recortes").select("id,rotulo").eq("organizacao_id", org.id).order("rotulo");

  const chave = await chaveDoPedido(corpo);
  const sessao = await buscarSessao(chave);
  if (!sessao || sessao.organizacao_id !== org.id) {
    return Response.json({ organizacao: org.nome, estado: org.estado, sessao: null });
  }
  if (corpo.chave) await gravarCookie(corpo.chave);

  if (corpo.recorte_id && !sessao.recorte_id) {
    if (!(recortes || []).some((r) => r.id === corpo.recorte_id)) return erro("Opção inválida.");
    await db().from("sessoes").update({ recorte_id: corpo.recorte_id, perguntas: 1 }).eq("id", sessao.id);
    await db().from("turnos").insert({
      sessao_id: sessao.id, ordem: 1, territorio: PRIMEIRA_PERGUNTA.territorio, pergunta: PRIMEIRA_PERGUNTA.texto,
    });
    sessao.recorte_id = corpo.recorte_id;
  }
  return Response.json({ organizacao: org.nome, recortes, sessao: await estado(sessao) });
}
