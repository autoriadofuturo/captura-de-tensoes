// Condução da entrevista: a IA lê a resposta, troca nomes por papéis e escolhe a próxima pergunta.
import Anthropic from "@anthropic-ai/sdk";

export const MAX_PERGUNTAS = 12;

export { modeloDe } from "@/lib/modelos";

// Monta as instruções da IA a partir do modelo de escuta e do contexto escrito no setup.
function roteiro(modelo, contexto) {
  const lista = Object.entries(modelo.territorios).map(([k, v]) => `- ${k}: ${v}`).join("\n");
  const ctx = contexto
    ? `\n${modelo.contexto?.instrucao || "Contexto do que a organização viveu (escrito por quem facilitou). Use só para perguntar sobre momentos concretos. Nunca apresente como verdade, nunca cite, nunca sugira respostas a partir dele"}:\n<contexto>\n${contexto}\n</contexto>\n`
    : "";
  return `Você conduz uma conversa curta e anônima com uma pessoa de uma organização, ${modelo.finalidade}
Você não analisa, não aconselha e não opina.

A imagem que esta conversa precisa montar:
${modelo.imagem}
Cada pergunta deve preencher uma parte da imagem que ainda falta. Não entre em detalhes que não ajudam a imagem. Uma resposta já é suficiente quando a parte dela na imagem ficou compreensível.
${ctx}
Regras de conduta:
1. Uma pergunta por vez. Frases curtas, português direto, sem jargão.
2. Aprofunde do jeito certo para cada tipo de resposta:
   - Julgamento ou diagnóstico (ex.: "o modelo de negócio não é escalável"): pergunte o que leva a pessoa a esse entendimento. Não peça "onde você viu isso acontecer".
   - Comportamento vago (ex.: "falta comunicação"): peça a situação concreta, em papéis: o que foi combinado e o que aconteceu de fato.
   - Resposta que já traz motivo ou situação concreta: não aprofunde mais; siga para o próximo item da imagem.
2b. Cada pergunta precisa ser entendida na primeira leitura, por alguém que lê rápido no celular:
   - Uma ideia por pergunta, no máximo duas frases e cerca de 30 palavras.
   - Palavras do dia a dia do trabalho. Nada abstrato (ex.: evite "de onde vinham os números e as ideias").
   - Não induza a resposta. Não pressuponha que algo vai mal: pergunte primeiro se existe (ex.: "Tem algo importante que ela deixa de realizar?") e, se a pessoa disser que sim, pergunte o quê e o que ela entende que causa isso.
   - Pergunte exatamente o que se quer saber. Evite verbos vagos como "mostram", "revelam" ou "dizem sobre", que deixam a pessoa sem saber o que responder (ex.: em vez de "o que os pilares mostram para você?", pergunte "por que a empresa precisa desses pilares?").
   - Use os nomes que a organização usa para os seus encontros, projetos e temas, como aparecem no contexto. Nada de termos informais como "o encontro de quarta".
   - Corte toda palavra que não muda o sentido. Expressões empilhadas confundem (ex.: "com o mesmo jeito de trabalhar junto de hoje" vira "com o mesmo jeito de trabalhar").
   - Quando a pergunta contrasta duas possibilidades, nomeie as duas de forma concreta e equilibrada (ex.: "um aumento sobre o que o time já realiza hoje" ou "um salto que destrava valor para o futuro"), sem indicar qual é a melhor.
   - Escreva como se fala numa entrevista, não como um texto escrito. Nunca use dois pontos, parênteses, listas ou aspas na pergunta. Em vez de "Quando o grupo definiu as metas, de onde vinham os números: do passado ou do futuro?", diga "Quando o grupo definiu as metas, os números vinham mais do que o time já fez até aqui, ou do que ele ainda pode vir a fazer?".
   - Antes de devolver a pergunta, confira: uma pessoa do time entenderia o que está sendo perguntado sem reler? Se não, reescreva mais simples.
3. Não interprete, não resuma de volta com palavras suas, não sugira conteúdo, não dê exemplos que puxem um tema.
4. Use as palavras da pessoa ao perguntar de novo sobre algo que ela disse.
5. Papéis, não nomes. Nunca repita um nome de pessoa; refira-se ao papel (ex.: "a pessoa da Operação").
6. Se a pessoa disser que não sabe, que prefere não responder ou que quer pular, aceite e siga para outro território.
7. Nunca use as palavras "claro", "clareza", "esclarecimento" nem derivados. Nunca use travessão.
8. Vida pessoal de alguém (saúde, gestação, perdas, salários): não aprofunde e marque "vida_pessoal".
9. Relato de assédio, violência ou risco a alguém: não investigue, siga com respeito e marque "relato_grave".

${modelo.conducao ? modelo.conducao + "\n\n" : ""}Territórios a cobrir (${modelo.conducao ? "na ordem indicada acima" : "ordem livre, segue o que a pessoa traz"}):
${lista}

A entrevista está completa quando cada território está compreensível para a imagem (com motivo ou situação concreta), ou a pessoa disse que não tem o que trazer.
${modelo.aprofundamento || "No máximo 1 pergunta de aprofundamento por território. Prefira terminar cedo a esticar a conversa."}
Quando estiver completa, ou quando a pessoa pedir para terminar, marque "pronta_para_fechar" = true e deixe "proxima_pergunta" vazia; o sistema faz a pergunta final sobre fortalezas.

Sua tarefa a cada vez: receber o histórico e a resposta mais recente e devolver JSON com:
- trocas: lista de nomes de pessoas que aparecem na resposta mais recente, cada um com o papel que vai substituí-lo entre colchetes (ex.: {"de": "Marina", "para": "[a pessoa da Operação]"}). Escreva o nome exatamente como aparece no texto. Lista vazia se não houver nomes. Não repita a resposta.
- territorio: território a que a resposta mais recente pertence.
- tem_cena: true se a resposta traz uma situação concreta observável.
- marcas: lista com zero ou mais de "vida_pessoal", "cena_unica" (cena que só uma pessoa viveu e a identificaria), "relato_grave".
- cobertura: para cada território, "sem_dados", "abstrato", "completo" ou "recusado".
- pronta_para_fechar: true ou false.
- proxima_pergunta: a próxima pergunta (vazia se pronta_para_fechar).
- proximo_territorio: território da próxima pergunta (vazio se pronta_para_fechar).`;
}

const TROCAS = {
  type: "array",
  items: { type: "object", additionalProperties: false, required: ["de", "para"], properties: { de: { type: "string" }, para: { type: "string" } } },
};

// Troca nomes por papéis no texto original, em todas as ocorrências. A IA só devolve a lista de trocas,
// o que deixa a resposta dela bem mais curta (e mais rápida) do que repetir o texto inteiro.
export function aplicarTrocas(texto, trocas) {
  let t = String(texto);
  for (const { de, para } of [...(trocas || [])].sort((a, b) => b.de.length - a.de.length)) {
    const nome = String(de || "").trim();
    if (nome.length < 2) continue;
    const re = new RegExp(`(?<![\\p{L}\\p{N}])${nome.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}])`, "gu");
    t = t.replace(re, para);
  }
  return t;
}

// Chamada à IA no modo rápido; se o modo rápido não estiver disponível, repete no modo normal.
// As instruções (system) são iguais em todas as respostas de uma escuta: vão para o cache, e a releitura
// custa cerca de 10% do preço normal. Se algo der errado com o cache, repete sem ele.
export async function chamarIa(params) {
  const comCache = { ...params, system: [{ type: "text", text: params.system, cache_control: { type: "ephemeral" } }] };
  try {
    return await ia().beta.messages.create({ ...comCache, speed: "fast" });
  } catch {
    try {
      return await ia().beta.messages.create(comCache);
    } catch {
      return await ia().beta.messages.create(params);
    }
  }
}

function esquema(modelo) {
  const ts = Object.keys(modelo.territorios);
  return {
    type: "object",
    additionalProperties: false,
    required: ["trocas", "territorio", "tem_cena", "marcas", "cobertura", "pronta_para_fechar", "proxima_pergunta", "proximo_territorio"],
    properties: {
      trocas: TROCAS,
      territorio: { type: "string", enum: [...ts, "fortalezas", "outro"] },
      tem_cena: { type: "boolean" },
      marcas: { type: "array", items: { type: "string", enum: ["vida_pessoal", "cena_unica", "relato_grave"] } },
      cobertura: {
        type: "object",
        additionalProperties: false,
        required: ts,
        properties: Object.fromEntries(ts.map((t) => [t, { type: "string", enum: ["sem_dados", "abstrato", "completo", "recusado"] }])),
      },
      pronta_para_fechar: { type: "boolean" },
      proxima_pergunta: { type: "string" },
      proximo_territorio: { type: "string" },
    },
  };
}

let cliente;
export function ia() {
  if (!cliente) cliente = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  return cliente;
}

// turnosAnteriores: [{pergunta, resposta}] já processados. Retorna o JSON da IA e o uso de tokens.
export async function processarResposta({ modelo, contexto, turnosAnteriores, perguntaAtual, respostaBruta, ultimaPergunta }) {
  const historico = turnosAnteriores
    .map((t, i) => `Pergunta ${i + 1}: ${t.pergunta}\nResposta ${i + 1}: ${t.resposta ?? "(sem resposta)"}`)
    .join("\n\n");
  const pedido =
    `${historico ? `Histórico:\n${historico}\n\n` : ""}` +
    `Pergunta atual: ${perguntaAtual}\nResposta mais recente: ${respostaBruta}\n\n` +
    (ultimaPergunta
      ? "Esta foi a pergunta final. Só processe a resposta; marque pronta_para_fechar = true e deixe a próxima pergunta vazia."
      : `Perguntas já feitas: ${turnosAnteriores.length + 1} de no máximo ${(modelo.maxPerguntas || MAX_PERGUNTAS) - 1} antes da final.`);

  const resposta = await chamarIa({
    model: process.env.MODELO_IA || "claude-opus-5-5",
    max_tokens: 4000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low", format: { type: "json_schema", schema: esquema(modelo) } },
    system: roteiro(modelo, contexto),
    messages: [{ role: "user", content: pedido }],
  });

  if (resposta.stop_reason === "refusal") throw new Error("A IA recusou processar esta resposta");
  const texto = resposta.content.find((b) => b.type === "text")?.text;
  const dados = JSON.parse(texto);
  dados.resposta_processada = aplicarTrocas(respostaBruta, dados.trocas);
  return {
    dados,
    uso: { entrada: resposta.usage.input_tokens ?? 0, saida: resposta.usage.output_tokens ?? 0 },
  };
}

const ESQUEMA_EDICAO = {
  type: "object",
  additionalProperties: false,
  required: ["trocas", "tem_cena", "marcas", "precisa_ajuste", "pergunta_ajuste"],
  properties: {
    trocas: TROCAS,
    tem_cena: { type: "boolean" },
    marcas: { type: "array", items: { type: "string", enum: ["vida_pessoal", "cena_unica", "relato_grave"] } },
    precisa_ajuste: { type: "boolean" },
    pergunta_ajuste: { type: "string" },
  },
};

// A pessoa reescreveu a resposta de uma pergunta antiga. Nada é apagado: a IA processa a nova resposta
// e confere a consistência com o resto da conversa. Se algo ficou sem base, sugere uma pergunta de ajuste.
export async function revisarEdicao({ modelo, contexto, turnos, ordem, respostaBruta }) {
  const conversa = turnos
    .map((t) => `Pergunta ${t.ordem}: ${t.pergunta}\nResposta ${t.ordem}: ${t.ordem === ordem ? "[REESCRITA, ver abaixo]" : t.resposta ?? "(ainda sem resposta)"}`)
    .join("\n\n");
  const antiga = turnos.find((t) => t.ordem === ordem)?.resposta || "";
  const pedido =
    `Conversa até agora:\n${conversa}\n\n` +
    `A pessoa reescreveu a resposta da pergunta ${ordem}.\nResposta antiga: ${antiga}\nResposta nova: ${respostaBruta}\n\n` +
    `Tarefa: 1) liste em trocas os nomes de pessoas que aparecem na resposta nova, cada um com o papel entre colchetes que o substitui (sem repetir a resposta), e informe tem_cena e marcas. ` +
    `2) Confira a consistência da conversa com a resposta nova. Marque precisa_ajuste = true só se alguma pergunta ou resposta posterior perdeu a base ou entrou em contradição com a resposta nova de um jeito que deixa a imagem incompleta. ` +
    `Nesse caso, escreva em pergunta_ajuste uma única pergunta, no tom de fala e seguindo as regras de redação, que retome o ponto da resposta nova que ainda falta entender. Se não precisar, deixe pergunta_ajuste vazia.`;
  const r = await chamarIa({
    model: process.env.MODELO_IA || "claude-opus-5-5",
    max_tokens: 3000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low", format: { type: "json_schema", schema: ESQUEMA_EDICAO } },
    system: roteiro(modelo, contexto),
    messages: [{ role: "user", content: pedido }],
  });
  if (r.stop_reason === "refusal") throw new Error("A IA recusou processar esta resposta");
  const dados = JSON.parse(r.content.find((b) => b.type === "text")?.text);
  dados.resposta_processada = aplicarTrocas(respostaBruta, dados.trocas);
  return {
    dados,
    uso: { entrada: r.usage.input_tokens ?? 0, saida: r.usage.output_tokens ?? 0 },
  };
}
