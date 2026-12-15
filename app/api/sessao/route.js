// Estado da conversa (GET/POST com chave) e escolha do lugar de onde a pessoa fala.
import { db, hoje } from "@/lib/db";
import { novaChave, resumo } from "@/lib/cripto";
import { modeloDe } from "@/lib/modelos";
import { chaveDoPedido, buscarSessao, gravarCookie, organizacaoPorLink, erro } from "@/lib/sessao";

async function estado(sessao) {
  const { data: turnos } = await db()
    .from("turnos").select("ordem,pergunta,resposta,territorio").eq("sessao_id", sessao.id).order("ordem");
  return { estado: sessao.estado, recorte_escolhido: Boolean(sessao.recorte_id) || (sessao.perguntas || 0) > 0, turnos: turnos || [] };
}

// POST { link, chave? , recorte_id? }
export async function POST(req) {
  const corpo = await req.json().catch(() => ({}));
  const org = await organizacaoPorLink(corpo.link);
  if (!org) return erro("Escuta não encontrada.", 404);
  const { data: recortes } = await db()
    .from("recortes").select("id,rotulo").eq("organizacao_id", org.id).order("rotulo");

  const chave = await chaveDoPedido(corpo);
  let sessao = await buscarSessao(chave);

  // Acesso direto: "Começar" cria a conversa e já devolve a primeira pergunta, numa chamada só.
  if (corpo.comecar && (!sessao || sessao.organizacao_id !== org.id)) {
    if (!["aberta", "rascunho"].includes(org.estado)) return erro("Esta escuta não está aberta.", 404);
    // Em teste, ninguém precisa de código: a contratante testa direto pelo link.
    if (org.acesso !== "direto" && org.estado !== "rascunho") return erro("Esta escuta pede código de entrada.", 403);
    if (org.prazo < hoje()) return erro("O prazo desta escuta terminou.");
    // Trava de custo: sem e-mail, qualquer pessoa com o link poderia começar. Limita a quantidade de conversas
    // ao total previsto de pessoas, com uma folga para quem perder a conversa e recomeçar.
    const { data: rs } = await db().from("recortes").select("pessoas").eq("organizacao_id", org.id);
    const previstas = (rs || []).reduce((t, r) => t + (r.pessoas || 0), 0);
    const limite = previstas + Math.max(3, Math.ceil(previstas * 0.3));
    const { count } = await db().from("sessoes").select("id", { count: "exact", head: true }).eq("organizacao_id", org.id);
    if ((count || 0) >= limite) return erro("Esta escuta já recebeu o número previsto de participantes. Fale com quem enviou o link.", 403);
    const nova = novaChave();
    const { data, error } = await db().from("sessoes").insert({ organizacao_id: org.id, hash_chave: resumo(nova) }).select("*").single();
    if (error) return erro("Não foi possível começar. Tente de novo.", 500);
    await gravarCookie(nova);
    sessao = data;
  }
  if (!sessao || sessao.organizacao_id !== org.id) {
    return Response.json({ organizacao: org.nome, estado: org.estado, acesso: org.estado === "rascunho" ? "direto" : org.acesso, max_perguntas: modeloDe(org.modelo).maxPerguntas || 12, abertura: modeloDe(org.modelo).abertura, uso: org.uso || modeloDe(org.modelo).uso, sessao: null });
  }
  if (corpo.chave) await gravarCookie(corpo.chave);

  // Escuta em teste ainda sem os grupos confirmados: a conversa começa direto, sem escolher grupo.
  if (!sessao.recorte_id && !(sessao.perguntas > 0) && !(recortes || []).length && org.estado === "rascunho") {
    await db().from("sessoes").update({ perguntas: 1 }).eq("id", sessao.id);
    await db().from("turnos").insert({
      sessao_id: sessao.id, ordem: 1, territorio: modeloDe(org.modelo).primeira.territorio, pergunta: modeloDe(org.modelo).primeira.texto,
    });
    sessao.perguntas = 1;
  }
  // Com um grupo só, não há o que escolher: a conversa começa direto.
  if (!sessao.recorte_id && (recortes || []).length === 1) corpo.recorte_id = recortes[0].id;
  if (corpo.recorte_id && !sessao.recorte_id) {
    if (!(recortes || []).some((r) => r.id === corpo.recorte_id)) return erro("Opção inválida.");
    await db().from("sessoes").update({ recorte_id: corpo.recorte_id, perguntas: 1 }).eq("id", sessao.id);
    await db().from("turnos").insert({
      sessao_id: sessao.id, ordem: 1, territorio: modeloDe(org.modelo).primeira.territorio, pergunta: modeloDe(org.modelo).primeira.texto,
    });
    sessao.recorte_id = corpo.recorte_id;
  }
  return Response.json({ organizacao: org.nome, abertura: modeloDe(org.modelo).abertura, max_perguntas: modeloDe(org.modelo).maxPerguntas || 12, uso: org.uso || modeloDe(org.modelo).uso, recortes, sessao: await estado(sessao) });
}
