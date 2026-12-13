// Consolidado para o Tércio. Um pedido por território (cabe no tempo da Netlify) e um pedido final de visão geral.
// Regras de anonimato: mínimo de 5 pessoas; trechos marcados como cena única ou vida pessoal nunca viram citação;
// relatos graves aparecem só como contagem.
import { db } from "@/lib/db";
import { ia, modeloDe } from "@/lib/entrevista";
import { adminLogado } from "@/lib/admin";
import { erro } from "@/lib/sessao";

export const maxDuration = 60;
const MINIMO_PESSOAS = 5;

const REGRAS = `Você consolida respostas anônimas de uma escuta organizacional para o facilitador Tércio.
Escreva em português direto, frases curtas, sem jargão de consultoria.
Nunca use as palavras "claro", "clareza", "esclarecimento" nem derivados. Nunca use travessão.
Anonimato é inegociável: nunca escreva nada que permita saber quem disse o quê. Não cite papéis ou áreas junto de uma fala quando isso identificar a pessoa.
Citações: só trechos curtos e literais, sem nomes, e só de respostas sem a marca [NAO_CITAR]. Se em dúvida, parafraseie de forma genérica.
Não invente. Diga quantas pessoas trouxeram cada tema (ex.: "6 de 11 pessoas"). Separe o que é padrão (várias pessoas) do que é ponto isolado.
Formato: Markdown simples, com subtítulos de nível 3 (###) e listas.`;

async function carregar(link) {
  const { data: org } = await db().from("organizacoes").select("id,nome,modelo,contexto").eq("link", link).maybeSingle();
  if (!org) return null;
  const { data: sessoes } = await db().from("sessoes").select("id,estado").eq("organizacao_id", org.id);
  const ids = (sessoes || []).map((s) => s.id);
  const { data: turnos } = ids.length
    ? await db().from("turnos").select("sessao_id,ordem,territorio,pergunta,resposta,tem_cena,marcas").in("sessao_id", ids).order("ordem")
    : { data: [] };
  // Embaralha as pessoas e troca o id por um número, para a IA nunca ver identificadores.
  const comResposta = ids.filter((id) => (turnos || []).some((t) => t.sessao_id === id && t.resposta));
  const ordem = comResposta.sort(() => Math.random() - 0.5);
  const numero = new Map(ordem.map((id, i) => [id, i + 1]));
  const respostas = (turnos || []).filter((t) => t.resposta && numero.has(t.sessao_id)).map((t) => ({ ...t, pessoa: numero.get(t.sessao_id) }));
  const concluidas = (sessoes || []).filter((s) => s.estado === "concluida").length;
  return { org, modelo: modeloDe(org.modelo), pessoas: ordem.length, concluidas, respostas };
}

function textoDe(respostas) {
  return respostas
    .map((t) => {
      const marcas = t.marcas || [];
      const naoCitar = marcas.includes("cena_unica") || marcas.includes("vida_pessoal") ? " [NAO_CITAR]" : "";
      return `Pessoa ${t.pessoa}${naoCitar}\nPergunta: ${t.pergunta}\nResposta: ${t.resposta}`;
    })
    .join("\n\n");
}

async function pedir(system, conteudo, maxTokens) {
  const r = await ia().beta.messages.create({
    model: process.env.MODELO_IA || "claude-opus-5-5",
    max_tokens: maxTokens,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low" },
    system,
    messages: [{ role: "user", content: conteudo }],
  });
  if (r.stop_reason === "refusal") throw new Error("recusa");
  return { texto: r.content.filter((b) => b.type === "text").map((b) => b.text).join("").trim(), uso: r.usage };
}

// POST { senha, link, passo }  passo: "resumo" | <território> | "visao_geral" (com secoes)
export async function POST(req) {
  const corpo = await req.json().catch(() => ({}));
  if (!(await adminLogado())) return erro("Entre de novo na área do facilitador.", 401);
  const dados = await carregar(String(corpo.link || ""));
  if (!dados) return erro("Escuta não encontrada.", 404);
  const { org, modelo, pessoas, concluidas, respostas } = dados;

  if (pessoas < MINIMO_PESSOAS) return erro(`Ainda há ${pessoas} pessoa(s) com respostas. O consolidado abre a partir de ${MINIMO_PESSOAS}, para proteger o anonimato.`, 409);

  const territorios = [...Object.keys(modelo.territorios), "fortalezas"];
  if (corpo.passo === "resumo") {
    const graves = respostas.filter((t) => (t.marcas || []).includes("relato_grave")).length;
    return Response.json({ organizacao: org.nome, modelo: modelo.nome, pessoas, concluidas, graves, territorios });
  }

  const contexto = org.contexto ? `\nContexto do trabalho, escrito pelo facilitador:\n${org.contexto}\n` : "";
  try {
    if (territorios.includes(corpo.passo)) {
      const t = corpo.passo;
      const doTema = respostas.filter((r) => r.territorio === t && !(r.marcas || []).includes("relato_grave"));
      if (!doTema.length) return Response.json({ secao: `## ${t}\n\nNenhuma resposta neste tema.` });
      const descricao = t === "fortalezas" ? "o que o grupo tem de mais forte" : modelo.territorios[t];
      const r = await pedir(
        REGRAS,
        `Escuta "${modelo.nome}" com ${pessoas} pessoas.${contexto}\nTema: ${t} (${descricao})\n\nRespostas deste tema:\n\n${textoDe(doTema)}\n\n` +
          `Escreva a seção deste tema: comece com "## " e um título curto em português. Depois: os padrões (com quantas pessoas), as cenas típicas descritas de forma genérica, até 3 citações curtas, e os pontos isolados que merecem atenção. No máximo 350 palavras.`,
        2500
      );
      return Response.json({ secao: r.texto });
    }
    if (corpo.passo === "visao_geral") {
      const secoes = String(corpo.secoes || "").slice(0, 40000);
      const r = await pedir(
        REGRAS,
        `Escuta "${modelo.nome}" com ${pessoas} pessoas.${contexto}\nAbaixo, as seções já consolidadas por tema:\n\n${secoes}\n\n` +
          `Escreva a abertura do consolidado: comece com "## Visão geral". Traga em até 250 palavras: os 3 a 5 achados principais que atravessam os temas, as tensões entre eles, e 3 perguntas que valem levar para a reunião. Não repita as seções.`,
        2000
      );
      return Response.json({ secao: r.texto });
    }
  } catch {
    return erro("A IA não respondeu agora. Tente de novo.", 502);
  }
  return erro("Passo inválido.");
}
