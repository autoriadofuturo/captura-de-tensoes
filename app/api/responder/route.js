// Passo 3: a pessoa responde; a IA processa e escolhe a próxima pergunta.
// Só a versão com nomes trocados por papéis é gravada.
import { db } from "@/lib/db";
import { processarResposta, MAX_PERGUNTAS, modeloDe } from "@/lib/entrevista";
import { chaveDoPedido, buscarSessao, erro } from "@/lib/sessao";

export const maxDuration = 60;

export async function POST(req) {
  const corpo = await req.json().catch(() => ({}));
  const texto = String(corpo.resposta || "").trim();
  if (!texto) return erro("Escreva ou fale a sua resposta.");
  if (texto.length > 6000) return erro("Resposta muito longa. Divida em duas partes.");

  const sessao = await buscarSessao(await chaveDoPedido(corpo));
  if (!sessao) return erro("Sessão não encontrada.", 401);
  if (sessao.estado === "concluida") return erro("Esta conversa já foi concluída.");

  const { data: turnos } = await db()
    .from("turnos").select("*").eq("sessao_id", sessao.id).order("ordem");
  const atual = turnos?.[turnos.length - 1];
  if (!atual || atual.resposta) return erro("Nenhuma pergunta aberta.");

  const { data: org } = await db().from("organizacoes").select("modelo,contexto").eq("id", sessao.organizacao_id).single();
  const modelo = modeloDe(org?.modelo);
  // Pergunta de ajuste depois do fechamento: só processa e volta para a revisão.
  const jaFechou = turnos.some((t) => t.territorio === "fortalezas" && t.resposta && t.ordem < atual.ordem);
  const ultima = atual.territorio === "fortalezas" || jaFechou;
  let r;
  try {
    r = await processarResposta({
      modelo,
      contexto: org?.contexto || "",
      turnosAnteriores: turnos.slice(0, -1),
      perguntaAtual: atual.pergunta,
      respostaBruta: texto,
      ultimaPergunta: ultima,
    });
  } catch {
    return erro("Não consegui registrar agora. Tente enviar de novo.", 502);
  }
  const d = r.dados;

  await db().from("turnos").update({
    resposta: d.resposta_processada,
    territorio: jaFechou ? "ajuste" : ultima ? "fortalezas" : d.territorio,
    tem_cena: d.tem_cena,
    marcas: d.marcas,
  }).eq("sessao_id", sessao.id).eq("ordem", atual.ordem);

  await db().rpc("somar_uso_ia", {
    p_organizacao_id: sessao.organizacao_id, p_entrada: r.uso.entrada, p_saida: r.uso.saida,
  });

  if (ultima) return Response.json({ revisar: true });

  const feitas = turnos.length;
  const fechar = d.pronta_para_fechar || !d.proxima_pergunta || feitas >= (modelo.maxPerguntas || MAX_PERGUNTAS) - 1;
  const proxima = fechar ? modelo.fechamento : { territorio: d.proximo_territorio || "outro", texto: d.proxima_pergunta };
  await db().from("turnos").insert({
    sessao_id: sessao.id, ordem: atual.ordem + 1, territorio: proxima.territorio, pergunta: proxima.texto,
  });
  await db().from("sessoes").update({ perguntas: feitas + 1 }).eq("id", sessao.id);
  return Response.json({ proxima_pergunta: proxima.texto, final: fechar });
}
