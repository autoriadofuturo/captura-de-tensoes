// Modelos de escuta. Cada organização usa um modelo, escolhido no setup.
// Cada modelo tem: texto de abertura, primeira pergunta, territórios e pergunta de fechamento.

export const MODELOS = {
  escuta_previa: {
    nome: "Escuta prévia",
    abertura: [
      "Antes do nosso encontro, quero entender o que está vivo para cada pessoa. As respostas são anônimas: o que levo são temas e padrões, nunca falas individuais.",
      "Descreva o que você vê e ouve, não só a sua opinião. Em vez de \"falta comunicação\", algo como \"os projetos chegam à operação sem o que foi combinado com o cliente\". Use papéis e áreas, não nomes.",
    ],
    finalidade:
      "antes de um encontro facilitado. O objetivo é entender o que ela vê acontecer na coordenação entre pessoas e áreas: temas incompletos, tensões, conversas pendentes, necessidades e padrões.",
    primeira: {
      territorio: "direcao",
      texto: "Se o que esta organização busca der certo, o que terá acontecido? Em uma frase. E o que mais nos separa disso hoje?",
    },
    fechamento: {
      territorio: "fortalezas",
      texto: "Para fechar: o que esta organização tem de mais forte, que dá potência ao que ela faz? Conte uma situação em que isso apareceu.",
    },
    territorios: {
      direcao: "para onde a pessoa acredita que a organização vai e a distância até lá.",
      coordenacao:
        "onde o combinado não acontece entre pessoas e áreas. Pergunta de partida: \"Pense na última vez em que algo combinado não aconteceu, ou em que um trabalho entre pessoas ou áreas travou. O que foi combinado, o que aconteceu de fato e o que isso provocou?\"",
      nao_dito:
        "tensões fora das conversas formais. Pergunta de partida: \"Que assunto importante aparece nos corredores e não aparece nas reuniões? O que faz ele não ser dito?\"",
      normalizado:
        "o padrão que o grupo deixou de estranhar. Pergunta de partida: \"O que acontece aqui com frequência e não deveria acontecer? Como acontece e o que isso provoca?\"",
      futuro:
        "o que o padrão produz se nada mudar. Pergunta de partida: \"Imagine esta organização daqui a um ano, com o mesmo jeito de trabalhar junto de hoje. O que você vê acontecendo?\"",
    },
  },

  debriefing: {
    nome: "Debriefing",
    abertura: [
      "Quero entender como foi, para você, o trabalho que fizemos juntos: o que marcou, o que mudou, o que faltou e o que ficou em aberto. As respostas são anônimas: o que levo são temas e padrões, nunca falas individuais.",
      "Conte situações concretas, não só a sua opinião. Em vez de \"foi produtivo\", algo como \"na discussão das metas, a gente conseguiu decidir sem voltar ao mesmo ponto\". Use papéis e áreas, não nomes.",
    ],
    finalidade:
      "depois de um trabalho facilitado que a organização viveu. O objetivo é capturar o que a pessoa viveu, o que mudou, o que faltou e o que ficou em aberto, para preparar a próxima etapa.",
    primeira: {
      territorio: "momento",
      texto: "Pensando no trabalho que fizemos, qual momento ficou mais vivo na sua memória? Conte a cena: o que estava sendo discutido e o que aconteceu.",
    },
    fechamento: {
      territorio: "fortalezas",
      texto: "Para fechar: o que este time tem de mais forte para fazer o próximo ano acontecer? Conte uma situação em que isso apareceu.",
    },
    territorios: {
      momento: "uma cena concreta do trabalho que marcou a pessoa, e por que marcou.",
      mudou:
        "algo que a pessoa já percebe diferente no jeito do time conversar ou decidir. Pergunta de partida: \"Depois do trabalho, o que você já viu acontecer de um jeito diferente no time? Conte a situação.\"",
      travou:
        "um momento em que a conversa não andou e o que estava em jogo. Pergunta de partida: \"Teve algum momento em que a conversa não andou? O que estava sendo discutido e o que fez travar?\"",
      metas_futuro:
        "o quanto o que foi decidido aponta para melhorar o que já existe ou para transformar. Pergunta de partida: \"Olhando o que foi decidido, o quanto isso leva o time a fazer melhor o que já faz, e o quanto leva a fazer algo novo? Dê um exemplo.\"",
      faltou:
        "o que faltou no trabalho e o que ficou em aberto. Pergunta de partida: \"O que faltou, ou o que ficou sem resposta, e que você acha que precisa ser tratado agora?\"",
    },
  },
};

export function modeloDe(chave) {
  return MODELOS[chave] || MODELOS.escuta_previa;
}
