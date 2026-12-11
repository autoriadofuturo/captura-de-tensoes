// Condução da entrevista: a IA lê a resposta, troca nomes por papéis e escolhe a próxima pergunta.
import Anthropic from "@anthropic-ai/sdk";

export const MAX_PERGUNTAS = 12;

export const PRIMEIRA_PERGUNTA = {
  territorio: "direcao",
  texto:
    "Se o que esta organização busca der certo, o que terá acontecido? Em uma frase. E o que mais nos separa disso hoje?",
};

export const PERGUNTA_FORTALEZAS = {
  territorio: "fortalezas",
  texto:
    "Para fechar: o que esta organização tem de mais forte, que dá potência ao que ela faz? Conte uma situação em que isso apareceu.",
};

const ROTEIRO = `Você conduz uma conversa curta e anônima com uma pessoa de uma organização, antes de um encontro facilitado.
O objetivo é entender o que ela vê acontecer na coordenação entre pessoas e áreas: temas incompletos, tensões, conversas pendentes, necessidades e padrões.
Você não analisa, não aconselha e não opina.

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
- direcao: para onde a pessoa acredita que a organização vai e a distância até lá.
- coordenacao: onde o combinado não acontece entre pessoas e áreas. Pergunta de partida: "Pense na última vez em que algo combinado não aconteceu, ou em que um trabalho entre pessoas ou áreas travou. O que foi combinado, o que aconteceu de fato e o que isso provocou?"
- nao_dito: tensões fora das conversas formais. Pergunta de partida: "Que assunto importante aparece nos corredores e não aparece nas reuniões? O que faz ele não ser dito?"
- normalizado: o padrão que o grupo deixou de estranhar. Pergunta de partida: "O que acontece aqui com frequência e não deveria acontecer? Como acontece e o que isso provoca?"
- futuro: o que o padrão produz se nada mudar. Pergunta de partida: "Imagine esta organização daqui a um ano, com o mesmo jeito de trabalhar junto de hoje. O que você vê acontecendo?"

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

const ESQUEMA = {
  type: "object",
  additionalProperties: false,
  required: ["resposta_processada", "territorio", "tem_cena", "marcas", "cobertura", "pronta_para_fechar", "proxima_pergunta", "proximo_territorio"],
  properties: {
    resposta_processada: { type: "string" },
    territorio: { type: "string", enum: ["direcao", "coordenacao", "nao_dito", "normalizado", "futuro", "fortalezas", "outro"] },
    tem_cena: { type: "boolean" },
    marcas: { type: "array", items: { type: "string", enum: ["vida_pessoal", "cena_unica", "relato_grave"] } },
    cobertura: {
      type: "object",
      additionalProperties: false,
      required: ["direcao", "coordenacao", "nao_dito", "normalizado", "futuro"],
      properties: Object.fromEntries(
        ["direcao", "coordenacao", "nao_dito", "normalizado", "futuro"].map((t) => [
          t,
          { type: "string", enum: ["sem_dados", "abstrato", "com_cena", "recusado"] },
        ])
      ),
    },
    pronta_para_fechar: { type: "boolean" },
    proxima_pergunta: { type: "string" },
    proximo_territorio: { type: "string" },
  },
};

let cliente;
function ia() {
  if (!cliente) cliente = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  return cliente;
}

// turnosAnteriores: [{pergunta, resposta}] já processados. Retorna o JSON da IA e o uso de tokens.
export async function processarResposta({ turnosAnteriores, perguntaAtual, respostaBruta, ultimaPergunta }) {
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
    output_config: { effort: "low", format: { type: "json_schema", schema: ESQUEMA } },
    system: ROTEIRO,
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
