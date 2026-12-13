// Modelos de escuta. Cada organização usa um modelo, escolhido no setup.
// Cada modelo tem: texto de abertura, primeira pergunta, territórios e pergunta de fechamento.

export const MODELOS = {
  escuta_previa: {
    nome: "Escuta prévia",
    abertura: [
      "Antes do nosso encontro, quero entender o que está vivo para cada pessoa. As respostas são anônimas: o que levo são temas e padrões, nunca falas individuais.",
      "Descreva o que você vê e ouve, não só a sua opinião. Em vez de \"falta comunicação\", algo como \"os projetos chegam à operação sem o que foi combinado com o cliente\". Use papéis e áreas, não nomes.",
    ],
    uso: "As respostas, reunidas em temas, serão usadas para preparar o nosso encontro.",
    finalidade:
      "antes de um encontro facilitado. O objetivo é entender o que ela vê acontecer na coordenação entre pessoas e áreas: temas incompletos, tensões, conversas pendentes, necessidades e padrões.",
    imagem:
      "Ao final, o facilitador precisa enxergar: o que a organização busca realizar (a estratégia traduzida em resultado), o que mais separa a organização disso, onde a coordenação entre pessoas e áreas falha, o que não é dito, o que virou normal e o que acontece se nada mudar.",
    maxPerguntas: 9,
    contexto: {
      rotulo: "Sobre o encontro",
      ajuda: "Um parágrafo, sem nomes. Do que o encontro vai tratar e o que você precisa saber antes dele. A IA usa para escolher o foco das perguntas.",
      instrucao: "Sobre o encontro que vem depois desta escuta (escrito por quem vai facilitar). Use para escolher o foco das perguntas e aprofundar o que mais importa para esse encontro. Nunca apresente como verdade, nunca cite, nunca sugira respostas a partir dele",
    },
    primeira: {
      territorio: "direcao",
      texto: "Se a estratégia desta organização der certo, o que terá acontecido? E o que mais separa a organização disso hoje?",
    },
    fechamento: {
      territorio: "fortalezas",
      texto: "Para fechar, o que esta organização tem de mais forte, que dá potência ao que ela faz? Conte uma situação em que isso apareceu.",
    },
    territorios: {
      direcao:
        "o que a pessoa entende que a organização busca realizar e o que mais separa disso hoje. Completo quando se sabe o resultado buscado e a principal distância, com o motivo que a pessoa tem para ver assim.",
      coordenacao:
        "onde o combinado não acontece entre pessoas e áreas. Pergunta de partida: \"Pense na última vez em que algo combinado não aconteceu, ou em que um trabalho entre pessoas ou áreas travou. O que foi combinado, o que aconteceu de fato e o que isso provocou?\"",
      nao_dito:
        "tensões fora das conversas formais. Pergunta de partida: \"Que assunto importante aparece nos corredores e não aparece nas reuniões? O que faz ele não ser dito?\"",
      normalizado:
        "o padrão que o grupo deixou de estranhar. Pergunta de partida: \"O que acontece aqui com frequência e não deveria acontecer? Como acontece e o que isso provoca?\"",
      futuro:
        "o que o padrão produz se nada mudar. Primeiro se existe algo importante que a organização deixa de realizar; se sim, o que a pessoa entende que causa isso. Completo quando se sabe se há algo travado, o quê, e a causa que a pessoa vê. Pergunta de partida: \"Imagine esta organização daqui a um ano, com o mesmo jeito de trabalhar. Tem algo importante que ela deixa de realizar?\" Se a resposta for sim, aprofunde com \"O que você entende que causa isso?\"",
    },
  },

  debriefing: {
    nome: "Debriefing de planejamento estratégico",
    abertura: [
      "Quero entender como foram, para você, as discussões do planejamento: os pilares, a revisão dos indicadores e as metas. O que funcionou, o que travou e o que pode melhorar. As respostas são anônimas: o que levo são temas e padrões, nunca falas individuais.",
      "Conte situações concretas e o motivo do que você pensa. Use papéis e áreas, não nomes.",
    ],
    uso: "As respostas, reunidas em temas, serão usadas para preparar o próximo encontro do grupo.",
    finalidade:
      "depois das sessões de planejamento estratégico que o time viveu, antes de uma reunião em que o grupo vai retomar pilares, indicadores e metas.",
    imagem:
      "Ao final, o facilitador precisa enxergar: o que aconteceu nas discussões dos pilares, da revisão dos indicadores (KRs) e das metas; como o grupo deliberou sobre metas, ajustes e prioridades de cada pilar (onde gastou mais tempo, que critério valeu, onde houve tensão e como se resolveu ou não); se a cabeça do grupo está ancorada no passado (comparações, ajustes incrementais) ou aberta à possibilidade; o que funcionou nas dinâmicas e vale manter; e o que precisa de aprimoramento.",
    maxPerguntas: 8,
    primeira: {
      territorio: "discussoes",
      texto: "Pensando nas discussões dos pilares, da revisão dos indicadores e das metas, qual momento ficou mais vivo para você? Conte o que aconteceu.",
    },
    fechamento: {
      territorio: "fortalezas",
      texto: "Para fechar, o que este time tem de mais forte para fazer a estratégia acontecer no próximo ano? Conte uma situação em que isso apareceu.",
    },
    territorios: {
      discussoes:
        "o que aconteceu nas discussões dos pilares, da revisão dos indicadores e das metas. Completo quando se sabe pelo menos um momento concreto e o que ele revelou para a pessoa.",
      deliberacao:
        "como o grupo discutiu as metas, os ajustes e as prioridades de cada pilar: onde gastou mais tempo, que critério valeu, onde houve tensão ou discordância e como isso foi resolvido ou ficou sem resolver. Pergunta de partida: \"Nas discussões das metas e das prioridades de cada pilar, onde o grupo gastou mais tempo? O que pesou na hora de decidir, e onde houve discordância?\"",
      ancoragem:
        "se as metas vêm como incremento do que já foi realizado ou como saltos que destravam valor para o futuro que o grupo está construindo. Nunca sugira qual é a melhor. Use esta pergunta como está, sem reformular: \"Pense nas metas que o grupo definiu. Elas são mais um aumento sobre o que o time já realiza hoje, ou são saltos que destravam valor para o futuro que vocês estão construindo? Conte o exemplo de uma meta.\"",
      funcionou:
        "o que funcionou nas dinâmicas e vale manter. Pergunta de partida: \"O que funcionou bem nessas discussões e vale manter na próxima?\"",
      aprimorar:
        "o que precisa de aprimoramento na forma de discutir e decidir. Pergunta de partida: \"E o que precisa melhorar na forma de o grupo discutir e decidir?\"",
    },
  },
};

export function modeloDe(chave) {
  return MODELOS[chave] || MODELOS.escuta_previa;
}
