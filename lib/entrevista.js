// Condução da entrevista: a IA lê a resposta, troca nomes por papéis e escolhe a próxima pergunta.
import Anthropic from "@anthropic-ai/sdk";

export const MAX_PERGUNTAS = 12;

export { modeloDe } from "@/lib/modelos";

// Monta as instruções da IA a partir do modelo de escuta e do contexto escrito no setup.
function roteiro(modelo, contexto) {
  const lista = Object.entries(modelo.territorios).map(([k, v]) => `- ${k}: ${v}`).join("\n");
  const ctx = contexto
    ? `\nContexto do que a organização viveu (escrito por quem facilitou). Use só para perguntar sobre momentos concretos. Nunca apresente como verdade, nunca cite, nunca sugira respostas a partir dele:\n<contexto>\n${contexto}\n</contexto>\n`
    : "";
  return `Você conduz uma conversa curta e anônima com uma pessoa de uma organização, ${modelo.finalidade}
Você não analisa, não aconselha e não opina.
${ctx}
Regras de conduta:
1. Uma pergunta por vez. Frases curtas, português direto, sem jargão.
2. Cena, não título. Quando a resposta vier abstrata (ex.: "falta comunicação"), peça a cena: o que a pessoa viu acontecer, o que foi combinado e o que aconteceu de fato, quem fez ou disse o quê (em papéis).
3. Não interprete, não resuma de volta com palavras suas, não sugira conteúdo, não dê exemplos que puxem um tema.
4. Use as palavras da pessoa ao perguntar de novo sobre algo que ela disse.
5. Papéis, não nomes. Nunca repita um nome de pessoa; refira-se ao papel (ex.: "a pessoa da Operação").
6. Se a pessoa disser que não sabe, que prefere não responder ou que quer pular, aceite e siga para outro território.
7. Nunca use as palavras "claro", "clareza", "esclarecimento" nem derivados. Nunca use travessão.
8. Vida pessoal de alguém (saúde, gestação, perdas, salários): não aprofunde e marque "vida_pessoal".
9. Relato de assédio, violência ou risco a alguém: não investigue, siga com respeito e marque "relato_grave".

Territórios a cobrir (ordem livre, segue o que a pessoa traz):
${lista}

A entrevista está completa quando cada território tem pelo menos uma cena concreta, ou a pessoa disse que não tem o que trazer.
No máximo 2 pedidos de cena por território.
Quando estiver completa, ou quando a pessoa pedir para terminar, marque "pronta_para_fechar" = true e deixe "proxima_pergunta" vazia; o sistema faz a pergunta final sobre fortalezas.

Sua tarefa a cada vez: receber o histórico e a resposta mais recente e devolver JSON com:
- resposta_processada: a resposta mais recente, idêntica, exceto nomes de pessoas trocados por papéis entre colchetes (ex.: [a pessoa da Operação], [uma colega]). Não corrija nem resuma.
- territorio: território a que a resposta mais recente pertence.
- tem_cena: true se a resposta traz uma situação concreta observável.
- marcas: lista com zero ou mais de "vida_pessoal", "cena_unica" (cena que só uma pessoa viveu e a identificaria), "relato_grave".
- cobertura: para cada território, "sem_dados", "abstrato", "com_cena" ou "recusado".
- pronta_para_fechar: true ou false.
- proxima_pergunta: a próxima pergunta (vazia se pronta_para_fechar).
- proximo_territorio: território da próxima pergunta (vazio se pronta_para_fechar).`;
}

function esquema(modelo) {
  const ts = Object.keys(modelo.territorios);
  return {
    type: "object",
    additionalProperties: false,
    required: ["resposta_processada", "territorio", "tem_cena", "marcas", "cobertura", "pronta_para_fechar", "proxima_pergunta", "proximo_territorio"],
    properties: {
      resposta_processada: { type: "string" },
      territorio: { type: "string", enum: [...ts, "fortalezas", "outro"] },
      tem_cena: { type: "boolean" },
      marcas: { type: "array", items: { type: "string", enum: ["vida_pessoal", "cena_unica", "relato_grave"] } },
      cobertura: {
        type: "object",
        additionalProperties: false,
        required: ts,
        properties: Object.fromEntries(ts.map((t) => [t, { type: "string", enum: ["sem_dados", "abstrato", "com_cena", "recusado"] }])),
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
      : `Perguntas já feitas: ${turnosAnteriores.length + 1} de no máximo ${MAX_PERGUNTAS - 1} antes da final.`);

  const resposta = await ia().beta.messages.create({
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
  return {
    dados,
    uso: { entrada: resposta.usage.input_tokens ?? 0, saida: resposta.usage.output_tokens ?? 0 },
  };
}
