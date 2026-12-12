// A pessoa reescreve a resposta de uma pergunta. Nenhuma resposta é apagada.
// A IA confere a consistência e, se preciso, coloca uma pergunta de ajuste como próxima pergunta.
import { db } from "@/lib/db";
import { revisarEdicao, modeloDe } from "@/lib/entrevista";
import { chaveDoPedido, buscarSessao, erro } from "@/lib/sessao";

export const maxDuration = 60;

export async function POST(req) {
  const corpo = await req.json().catch(() => ({}));
  const ordem = Number(corpo.ordem);
  const texto = String(corpo.resposta || "").trim();
  if (!Number.isInteger(ordem) || ordem < 1) return erro("Pergunta inválida.");
  if (!texto) return erro("Escreva a nova resposta.");
  if (texto.length > 6000) return erro("Resposta muito longa. Divida em duas partes.");

  const sessao = await buscarSessao(await chaveDoPedido(corpo));
  if (!sessao) return erro("Sessão não encontrada.", 401);
  if (sessao.estado === "concluida") return erro("Esta conversa já foi concluída.");

  const { data: turnos } = await db().from("turnos").select("*").eq("sessao_id", sessao.id).order("ordem");
  const alvo = (turnos || []).find((t) => t.ordem === ordem);
  if (!alvo?.resposta) return erro("Essa pergunta ainda não tem resposta.");

  const { data: org } = await db().from("organizacoes").select("modelo,contexto").eq("id", sessao.organizacao_id).single();
  let r;
  try {
    r = await revisarEdicao({ modelo: modeloDe(org?.modelo), contexto: org?.contexto || "", turnos, ordem, respostaBruta: texto });
  } catch {
    return erro("Não consegui registrar agora. Tente de novo.", 502);
  }
  const d = r.dados;
  await db().from("turnos").update({ resposta: d.resposta_processada, tem_cena: d.tem_cena, marcas: d.marcas })
    .eq("sessao_id", sessao.id).eq("ordem", ordem);
  await db().rpc("somar_uso_ia", { p_organizacao_id: sessao.organizacao_id, p_entrada: r.uso.entrada, p_saida: r.uso.saida });

  const ajuste = d.precisa_ajuste && d.pergunta_ajuste.trim();
  if (ajuste) {
    const ultimo = turnos[turnos.length - 1];
    if (!ultimo.resposta) {
      // Há uma pergunta aberta: ela é trocada pela pergunta de ajuste.
      await db().from("turnos").update({ pergunta: d.pergunta_ajuste.trim(), territorio: "ajuste" })
        .eq("sessao_id", sessao.id).eq("ordem", ultimo.ordem);
    } else {
      // Conversa já na revisão: a pergunta de ajuste entra no fim.
      await db().from("turnos").insert({ sessao_id: sessao.id, ordem: ultimo.ordem + 1, territorio: "ajuste", pergunta: d.pergunta_ajuste.trim() });
    }
  }
  return Response.json({ ok: true, ajuste: Boolean(ajuste) });
}
