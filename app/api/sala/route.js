// Fluxo do grupo na dinâmica em sala (celular ou computador, sem login).
// O aparelho guarda um token aleatório; o banco guarda só o resumo (hash) dele.
import { createHash } from "node:crypto";
import { db } from "@/lib/db";
import { erro } from "@/lib/sessao";
import { faseDaSessao, aceitaGravacao, rodadaViva, juntarItens, MAX_ITENS, EXTRA_S, JANELA_S } from "@/lib/sala";
import { responderEntendimento, devolverForma } from "@/lib/sala-ia";

const hashToken = (t) => createHash("sha256").update(`sala:${t}`).digest("hex");
const txt = (v, n) => String(v ?? "").slice(0, n);

async function contexto(link, token) {
  const { data: encontro } = await db().from("encontros").select("id,nome,cliente,status").eq("link", String(link || "")).maybeSingle();
  if (!encontro || encontro.status === "encerrado") return { encontro };
  const { data: rodadas } = await db().from("rodadas").select("*").eq("encontro_id", encontro.id).eq("status", "aberta").order("numero", { ascending: false }).limit(1);
  const rodada = rodadas?.[0] || null;
  let sessao = null, trabalho = null, situacao = null;
  if (rodada && token && /^[a-zA-Z0-9-]{16,80}$/.test(token)) {
    const { data: s } = await db().from("sessoes_sala").select("*").eq("rodada_id", rodada.id).eq("hash_token", hashToken(token)).maybeSingle();
    sessao = s;
    if (sessao) {
      const { data: t } = await db().from("trabalhos").select("*").eq("sessao_id", sessao.id).eq("atual", true).maybeSingle();
      trabalho = t;
      if (trabalho) {
        const { data: si } = await db().from("situacoes").select("id,codigo,titulo,descricao,origem,base_contexto").eq("id", trabalho.situacao_id).maybeSingle();
        situacao = si;
      }
    }
  }
  return { encontro, rodada, sessao, trabalho, situacao };
}

function resposta(ctx, extra = {}) {
  const { encontro, rodada, sessao, trabalho, situacao } = ctx;
  const viva = rodadaViva(rodada);
  return Response.json({
    agora: new Date().toISOString(),
    encontro: encontro ? { nome: encontro.nome, cliente: encontro.cliente } : null,
    rodada: viva ? { numero: rodada.numero, termina_em: rodada.termina_em } : null,
    sessao: viva && sessao ? { extensao_usada: sessao.extensao_usada, extensao_ate: sessao.extensao_ate } : null,
    fase: viva ? faseDaSessao(rodada, sessao) : "sem_rodada",
    trabalho: viva && trabalho ? {
      etapa: trabalho.etapa,
      entendeu: trabalho.entendeu,
      pergunta_entendimento: trabalho.pergunta_entendimento,
      resposta_entendimento: trabalho.resposta_entendimento,
      situacao_desejada: trabalho.situacao_desejada || "",
      itens: (trabalho.itens || []).map(({ texto_original, classificacao_ia, ...i }) => ({ ...i, devolvido: Boolean(i.devolucao_ia) })),
      responsavel: trabalho.responsavel || "",
      prazo_situacao: trabalho.prazo_situacao || "",
      status: trabalho.status,
    } : null,
    situacao: viva && situacao ? { codigo: situacao.codigo, titulo: situacao.titulo, descricao: situacao.descricao } : null,
    max_itens: MAX_ITENS,
    ...extra,
  });
}

async function registrarIa(encontroId, funcao, situacao, rodada, entrada, saida, uso) {
  await db().from("uso_ia_sala").insert({ encontro_id: encontroId, funcao, situacao_id: situacao?.id || null, rodada_numero: rodada?.numero || null, entrada, saida, tokens_entrada: uso?.entrada || null, tokens_saida: uso?.saida || null });
}

// Entrega a próxima situação da fila a esta sessão (operação atômica no banco).
async function entregar(ctx) {
  const { data: novaId, error } = await db().rpc("receber_situacao", { p_encontro: ctx.encontro.id });
  if (error) throw error;
  if (!novaId) return null;
  const { data: t, error: e2 } = await db().from("trabalhos").insert({ encontro_id: ctx.encontro.id, sessao_id: ctx.sessao.id, situacao_id: novaId, rodada_numero: ctx.rodada.numero }).select("*").single();
  if (e2) {
    // Outra aba desta mesma sessão pegou uma situação ao mesmo tempo: devolve esta à fila.
    await db().from("situacoes").update({ status: "disponivel" }).eq("id", novaId);
    return "conflito";
  }
  return t;
}

export async function POST(req) {
  const c = await req.json().catch(() => ({}));
  const acao = String(c.acao || "estado");
  const token = String(c.token || "");
  let ctx = await contexto(c.link, token);
  if (!ctx.encontro) return erro("Link não encontrado. Confira com o facilitador.", 404);
  if (ctx.encontro.status === "encerrado") return Response.json({ agora: new Date().toISOString(), encerrado: true, fase: "sem_rodada" });

  if (acao === "estado") return resposta(ctx);

  const viva = rodadaViva(ctx.rodada);
  if (!viva) return resposta(ctx, { aviso: "A rodada não está aberta." });

  if (acao === "receber") {
    if (!/^[a-zA-Z0-9-]{16,80}$/.test(token)) return erro("Recarregue a página.");
    if (faseDaSessao(ctx.rodada, ctx.sessao) !== "correndo") return resposta(ctx, { aviso: "O tempo desta rodada acabou." });
    if (!ctx.sessao) {
      const { data: s, error } = await db().from("sessoes_sala").insert({ encontro_id: ctx.encontro.id, rodada_id: ctx.rodada.id, hash_token: hashToken(token), teste: ctx.encontro.status === "rascunho" }).select("*").single();
      if (error) { ctx = await contexto(c.link, token); } else ctx.sessao = s;
    }
    if (!ctx.trabalho) {
      const t = await entregar(ctx);
      if (!t) return resposta(ctx, { fila_vazia: true });
      ctx = await contexto(c.link, token);
    }
    return resposta(ctx);
  }

  if (!ctx.sessao || !ctx.trabalho) return resposta(ctx, { aviso: "Toque em Receber situação." });
  const { trabalho } = ctx;

  if (acao === "extensao") {
    const fase = faseDaSessao(ctx.rodada, ctx.sessao);
    const atrasado = !ctx.sessao.extensao_usada && Date.now() <= new Date(ctx.rodada.termina_em).getTime() + (JANELA_S + 5) * 1000;
    if (fase !== "janela" && !(fase === "encerrada" && atrasado)) return resposta(ctx, { aviso: "Não é mais possível pedir tempo extra." });
    const ate = new Date(Date.now() + EXTRA_S * 1000).toISOString();
    await db().from("sessoes_sala").update({ extensao_usada: true, extensao_ate: ate }).eq("id", ctx.sessao.id).eq("extensao_usada", false);
    return resposta(await contexto(c.link, token));
  }

  if (trabalho.status === "enviado") return resposta(ctx, { aviso: "Este trabalho já foi enviado." });
  if (!aceitaGravacao(ctx.rodada, ctx.sessao)) return resposta(ctx, { aviso: "O tempo acabou. Registramos até onde vocês chegaram." });

  if (acao === "entendemos") {
    await db().from("trabalhos").update({ entendeu: true, etapa: Math.max(2, trabalho.etapa), atualizado_em: new Date().toISOString() }).eq("id", trabalho.id);
    return resposta(await contexto(c.link, token));
  }

  if (acao === "perguntar") {
    if (trabalho.pergunta_entendimento) return resposta(ctx, { aviso: "A pergunta de entendimento já foi feita." });
    const pergunta = txt(c.pergunta, 600).trim();
    if (pergunta.length < 3) return erro("Escreva a pergunta.");
    // Grava a pergunta antes de chamar a IA: garante uma só pergunta, mesmo com dois toques.
    const { data: marcado } = await db().from("trabalhos").update({ pergunta_entendimento: pergunta, entendeu: false }).eq("id", trabalho.id).is("pergunta_entendimento", null).select("id");
    if (!marcado?.length) return resposta(await contexto(c.link, token));
    let texto;
    try {
      const r = await responderEntendimento({ situacao: ctx.situacao, pergunta });
      texto = r.texto;
      await registrarIa(ctx.encontro.id, "entendimento", ctx.situacao, ctx.rodada, { pergunta }, { texto }, r.uso);
    } catch {
      texto = "Não consegui responder agora. Vocês podem seguir com o que entenderam ou pedir outra situação.";
      await registrarIa(ctx.encontro.id, "entendimento", ctx.situacao, ctx.rodada, { pergunta }, { erro: true }, null);
    }
    await db().from("trabalhos").update({ resposta_entendimento: texto, atualizado_em: new Date().toISOString() }).eq("id", trabalho.id);
    return resposta(await contexto(c.link, token));
  }

  if (acao === "seguir") {
    if (!trabalho.resposta_entendimento) return erro("Primeiro façam a pergunta ou confirmem que entenderam.");
    await db().from("trabalhos").update({ etapa: Math.max(2, trabalho.etapa), atualizado_em: new Date().toISOString() }).eq("id", trabalho.id);
    return resposta(await contexto(c.link, token));
  }

  if (acao === "trocar") {
    if (!trabalho.resposta_entendimento) return erro("A troca só é possível depois da pergunta de entendimento.");
    if (trabalho.etapa > 1) return erro("Vocês já começaram a trabalhar esta situação.");
    // Tira a atual primeiro (libera o vínculo único da sessão) e então pega a próxima da fila.
    await db().from("trabalhos").update({ atual: false, trocada: true, atualizado_em: new Date().toISOString() }).eq("id", trabalho.id);
    const t = await entregar({ ...ctx });
    if (!t || t === "conflito") {
      await db().from("trabalhos").update({ atual: true, trocada: false }).eq("id", trabalho.id);
      return resposta(await contexto(c.link, token), { fila_vazia: !t });
    }
    await db().from("situacoes").update({ status: "aprofundamento" }).eq("id", trabalho.situacao_id);
    return resposta(await contexto(c.link, token));
  }

  if (acao === "salvar" || acao === "enviar") {
    const mudancas = {
      etapa: Math.min(6, Math.max(trabalho.etapa, parseInt(c.etapa, 10) || 1)),
      situacao_desejada: txt(c.situacao_desejada, 3000),
      itens: juntarItens(trabalho.itens, c.itens),
      responsavel: txt(c.responsavel, 200).trim() || null,
      prazo_situacao: /^\d{4}-\d{2}-\d{2}$/.test(String(c.prazo_situacao || "")) ? c.prazo_situacao : null,
      atualizado_em: new Date().toISOString(),
    };
    if (acao === "enviar") {
      if (!mudancas.situacao_desejada.trim()) return erro("Falta descrever a situação desejada.");
      mudancas.status = "enviado";
      mudancas.enviado_em = new Date().toISOString();
      mudancas.etapa = 6;
    }
    const { error } = await db().from("trabalhos").update(mudancas).eq("id", trabalho.id).eq("status", "rascunho");
    if (error) return erro("Não consegui gravar agora. Tentando de novo.", 500);
    if (acao === "enviar") await db().from("situacoes").update({ status: "trabalhada" }).eq("id", trabalho.situacao_id);
    return resposta(await contexto(c.link, token), { gravado: true });
  }

  if (acao === "devolver") {
    const id = String(c.item_id || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40);
    const texto = txt(c.texto, 2000).trim();
    if (!id || texto.length < 3) return erro("Escreva o item antes.");
    // Grava antes o que o aparelho tem, para não perder nada.
    let itens = juntarItens(trabalho.itens, c.itens || trabalho.itens);
    let item = itens.find((x) => x.id === id);
    if (!item) {
      if (itens.length >= MAX_ITENS) return erro(`No máximo ${MAX_ITENS} itens.`);
      item = juntarItens([], [{ id, texto_final: texto }])[0];
      itens.push(item);
    }
    if (item.devolucao_ia) return resposta(ctx, { aviso: "Este item já teve a devolução." });
    let dados;
    try {
      const r = await devolverForma({ situacao: ctx.situacao, desejada: c.situacao_desejada ?? trabalho.situacao_desejada, texto });
      dados = r.dados;
      await registrarIa(ctx.encontro.id, "devolucao", ctx.situacao, ctx.rodada, { texto }, dados, r.uso);
    } catch {
      dados = { classificacao: null, devolucao: "Não consegui ler agora.", pergunta: "O que alguém veria acontecendo, e quem faz?" };
      await registrarIa(ctx.encontro.id, "devolucao", ctx.situacao, ctx.rodada, { texto }, { erro: true }, null);
    }
    itens = itens.map((x) => (x.id === id ? { ...x, texto_original: texto, texto_final: texto, devolucao_ia: dados.devolucao, pergunta_ia: dados.pergunta, classificacao_ia: dados.classificacao } : x));
    await db().from("trabalhos").update({ itens, situacao_desejada: c.situacao_desejada != null ? txt(c.situacao_desejada, 3000) : trabalho.situacao_desejada, etapa: Math.max(3, trabalho.etapa), atualizado_em: new Date().toISOString() }).eq("id", trabalho.id);
    return resposta(await contexto(c.link, token));
  }

  return erro("Ação desconhecida.");
}

export const dynamic = "force-dynamic";
