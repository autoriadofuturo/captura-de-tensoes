// Consolidado para o Tércio. Um pedido por território (cabe no tempo da Netlify) e um pedido final de visão geral.
// Regras de anonimato: mínimo de 5 pessoas; trechos marcados como cena única ou vida pessoal nunca viram citação;
// relatos graves aparecem só como contagem.
import { db } from "@/lib/db";
import { ia, modeloDe } from "@/lib/entrevista";
import { adminLogado } from "@/lib/admin";
import { erro } from "@/lib/sessao";

export const maxDuration = 60;
const MINIMO_PESSOAS = 5;

const REGRAS = `Você consolida respostas anônimas de uma escuta organizacional para o facilitador Tércio, que vai preparar uma reunião sem ler as respostas originais.
Escreva em português direto, frases curtas, sem jargão de consultoria.
Nunca use as palavras "claro", "clareza", "esclarecimento" nem derivados. Nunca use travessão.

Precisão acima de tudo:
- Cada achado diz concretamente o que acontece, onde e como, usando as palavras das pessoas. Proibido frase abstrata ou de efeito, do tipo "a visão mexeu, mas as metas não acompanham". Se você não consegue dizer o achado de forma concreta, ele não é um achado.
- Não generalize além do que foi dito. Não junte coisas diferentes num mesmo achado.
- Separe sempre o que foi dito da sua leitura. Uma leitura sua só entra marcada como "Leitura:" e em uma frase.
- Diga quantas pessoas sustentam cada achado (ex.: "4 de 11 pessoas"), contando pessoas diferentes, não respostas. Separe padrão (3 ou mais pessoas) de ponto isolado.
- Não invente nada.

Rastreabilidade: embaixo de cada achado, em "De onde veio", traga os trechos originais que o sustentam, literais e entre aspas, com o número da pessoa (ex.: Pessoa 3). Esses trechos são só para o facilitador.
Respostas com a marca [NAO_CITAR] nunca aparecem literais: use uma paráfrase curta marcada com "(paráfrase)".
Anonimato: nunca acrescente papel, área ou detalhe que identifique quem disse.
Formato: Markdown simples.`;

async function carregar(link) {
  const { data: org } = await db().from("organizacoes").select("id,nome,modelo,contexto,uso,relatorio_abertura,relatorio_fechamento").eq("link", link).maybeSingle();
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

const ESQUEMA_DECK = {
  type: "object",
  additionalProperties: false,
  required: ["titulo_capa", "subtitulo_capa", "slides"],
  properties: {
    titulo_capa: { type: "array", items: { type: "string" } },
    subtitulo_capa: { type: "string" },
    slides: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["modelo", "fundo", "eyebrow", "titulo", "frase", "cartoes"],
        properties: {
          modelo: { type: "string", enum: ["cartoes", "afirmacao"] },
          fundo: { type: "string", enum: ["escuro", "papel"] },
          eyebrow: { type: "string" },
          titulo: { type: "string" },
          frase: { type: "string" },
          cartoes: { type: "array", items: { type: "object", additionalProperties: false, required: ["titulo", "texto"], properties: { titulo: { type: "string" }, texto: { type: "string" } } } },
        },
      },
    },
  },
};

const REGRAS_DECK = `Você monta o roteiro de uma apresentação executiva da Autoria do Futuro, a partir de um consolidado de escuta. Ela será projetada para o próprio grupo que respondeu.
Regras:
- Anonimato total: nenhum trecho literal, nenhuma fala atribuível, nenhum papel ou área ligado a uma fala. Só temas, padrões e números ("4 de 11 pessoas").
- Os títulos dos slides são conclusões concretas, não temas. Lidos em sequência, contam a história. Até cerca de 110 caracteres.
- Precisão: nada abstrato ou de efeito. Use as palavras do grupo.
- Português direto, frases curtas, sem jargão de consultoria e sem inglês desnecessário. Nunca use "claro", "clareza" ou derivados, nem travessão. Evite "nunca", "ninguém" e causa e efeito garantida. Não culpe a liderança; descreva padrões do sistema.
- Modelos: "cartoes" (2 ou 3 cartões; título do cartão até 40 caracteres; texto até 110 caracteres) e "afirmacao" (uma frase grande, até 120 caracteres, no campo frase). Campos que o modelo não usa vão vazios ([] ou "").
- Alterne fundo "escuro" e "papel". "eyebrow" é um rótulo curto em caixa alta (ex.: "O que o grupo viveu").
- Sequência: 1 afirmação de abertura com o achado central; 1 slide de cartões por tema relevante (na ordem do consolidado); 1 slide de fortalezas; 1 slide de cartões com 3 perguntas para o encontro. Entre 6 e 9 slides no total.
- titulo_capa: 2 linhas curtas. subtitulo_capa: nome da organização e o encontro a que se destina.`;

async function pedir(system, conteudo, maxTokens, formato) {
  const r = await ia().beta.messages.create({
    model: process.env.MODELO_IA || "claude-opus-5-5",
    max_tokens: maxTokens,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: formato ? { effort: "low", format: { type: "json_schema", schema: formato } } : { effort: "low" },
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

  // O facilitador vê o consolidado com qualquer número de pessoas. O mínimo de 5 vale para o que vai à organização
  // (a apresentação), porque com poucas pessoas fica fácil reconhecer quem disse o quê.
  if (pessoas < 1) return erro("Ainda não há respostas nesta escuta.", 409);
  if (corpo.passo === "apresentacao" && pessoas < MINIMO_PESSOAS) return erro(`A apresentação vai para a organização e só é gerada a partir de ${MINIMO_PESSOAS} pessoas com respostas, para proteger o anonimato. Hoje há ${pessoas}.`, 409);

  const territorios = [...Object.keys(modelo.territorios), "fortalezas"];
  if (corpo.passo === "resumo") {
    const graves = respostas.filter((t) => (t.marcas || []).includes("relato_grave")).length;
    return Response.json({ organizacao: org.nome, modelo: modelo.nome, pessoas, concluidas, graves, territorios, minimo: MINIMO_PESSOAS });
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
          `Escreva a seção deste tema neste formato:\n` +
          `## <título curto do tema>\n` +
          `### <achado 1, uma frase concreta>\n**Quantas pessoas:** X de ${pessoas}\n**De onde veio:**\n- "trecho literal" (Pessoa N)\n- ...\n**Leitura:** <opcional, uma frase>\n` +
          `(repita para cada achado, do mais sustentado para o menos)\n` +
          `### Pontos isolados\n- <ponto concreto> (Pessoa N: "trecho")\n` +
          `No máximo 4 achados e 3 trechos por achado.`,
        3500
      );
      return Response.json({ secao: r.texto });
    }
    if (corpo.passo === "apresentacao") {
      const consolidado = String(corpo.secoes || "").slice(0, 60000);
      const r = await pedir(
        REGRAS_DECK,
        `Organização: ${org.nome}. Escuta "${modelo.nome}" com ${pessoas} pessoas.${org.uso ? `\nUso: ${org.uso}` : ""}\n\nConsolidado:\n\n${consolidado}`,
        4000,
        ESQUEMA_DECK
      );
      return Response.json({ organizacao: org.nome, deck: JSON.parse(r.texto) });
    }
    if (corpo.passo === "fechamento") {
      if (!org.relatorio_fechamento) return Response.json({ secao: "" });
      const secoes = String(corpo.secoes || "").slice(0, 60000);
      const r = await pedir(
        REGRAS,
        `Escuta "${modelo.nome}" com ${pessoas} pessoas.${contexto}\nAbaixo, as seções já consolidadas:\n\n${secoes}\n\n` +
          `Escreva a seção final do consolidado: comece com "## Para fechar o quadro". O facilitador pediu que o fim do relatório mostre:\n${org.relatorio_fechamento}\n` +
          `Em até 400 palavras, responda a esse pedido de forma concreta, com quantas pessoas sustentam cada ponto e de qual tema vem. Se algo pedido não apareceu nas respostas, diga isso. Não traga trechos novos.`,
        3000
      );
      return Response.json({ secao: r.texto });
    }
    if (corpo.passo === "visao_geral") {
      const secoes = String(corpo.secoes || "").slice(0, 40000);
      const r = await pedir(
        REGRAS,
        `Escuta "${modelo.nome}" com ${pessoas} pessoas.${contexto}\nAbaixo, as seções já consolidadas por tema:\n\n${secoes}\n\n` +
          (org.relatorio_abertura
            ? `Escreva a abertura do consolidado: comece com "## O que importa para o próximo encontro". O facilitador pediu que a abertura mostre:\n${org.relatorio_abertura}\n` +
              `Em até 400 palavras, organize os padrões que respondem a esse pedido, cada um concreto, com quantas pessoas o sustentam e de qual tema vem (ex.: "ver Deliberação"). Termine com 3 perguntas que valem levar para o encontro. Não repita as seções e não traga trechos novos.`
            : `Escreva a abertura do consolidado: comece com "## Visão geral". Em até 300 palavras: os 3 a 5 achados principais que atravessam os temas, cada um concreto, com quantas pessoas o sustentam e de qual tema vem (ex.: "ver Deliberação"); as tensões entre eles, ditas de forma concreta; e 3 perguntas que valem levar para a reunião. Não repita as seções e não traga trechos novos.`),
        2000
      );
      return Response.json({ secao: r.texto });
    }
  } catch {
    return erro("A IA não respondeu agora. Tente de novo.", 502);
  }
  return erro("Passo inválido.");
}
