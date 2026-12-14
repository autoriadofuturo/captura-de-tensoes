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
      "antes de um encontro facilitado. A escuta tem duas partes que se combinam. A primeira é o passado que precisa ser resolvido: conversas e decisões em aberto, combinados que não aconteceram e tensões que ninguém tratou. A segunda é o futuro que a organização busca construir: o que precisa ser feito, o que é prioritário endereçar e quais saltos são necessários para entregar a estratégia. Busque casos e exemplos específicos (sem nomes), porque é a partir deles que o facilitador enxerga os padrões, endereça as pendências e começa a dar forma às iniciativas.",
    imagem:
      "Ao final, o facilitador precisa enxergar duas coisas. Do passado: as pendências específicas (conversas, decisões e combinados em aberto) e o que as mantém abertas, as tensões não tratadas, o que não é dito e o que virou normal. Do futuro: o que a organização busca realizar, o que as pessoas entendem que é prioritário fazer para chegar lá e o que deixa de ser realizado se nada mudar. Com isso ele identifica os padrões e as primeiras formas das iniciativas.",
    maxPerguntas: 10,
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
        "onde o combinado não acontece entre pessoas e áreas. Pergunta de partida: \"Nos últimos meses, teve algo combinado entre pessoas ou áreas que não aconteceu como o previsto? Se teve, conte o que foi combinado e o que aconteceu.\"",
      nao_dito:
        "tensões fora das conversas formais. Pergunta de partida: \"Tem algum assunto importante que aparece nas conversas de corredor e não aparece nas reuniões? Se tem, o que faz ele não ser dito?\"",
      normalizado:
        "o padrão que o grupo deixou de estranhar. Pergunta de partida: \"Tem algo que acontece aqui com frequência e que você acha que não deveria acontecer? Se tem, como isso acontece?\"",
      prioridades:
        "o que a pessoa entende que é prioritário fazer ou endereçar para a organização realizar o futuro que busca. Interessa o que seria um salto, e não só mais do mesmo. Completo quando se sabe pelo menos uma prioridade concreta e o que leva a pessoa a vê-la assim. Pergunta de partida: \"Para a organização chegar a esse futuro, o que você entende que é prioritário fazer? O que te leva a esse entendimento?\"",
      pendencias:
        "conversas, decisões ou combinados que ficaram em aberto no grupo e que precisam vir para a mesa. Busque o caso específico (o assunto, entre quais papéis ou áreas, desde quando), sem nomes, e o que impede que seja resolvido. Completo quando se sabe pelo menos uma pendência concreta e o que a mantém aberta, ou quando a pessoa diz que não vê nenhuma. Pergunta de partida: \"Tem alguma conversa ou decisão que ficou pendente no grupo e que precisa ser resolvida? Se tem, qual é e o que impede que ela aconteça?\"",
      futuro:
        "o que o padrão produz se nada mudar. Primeiro se existe algo importante que a organização deixa de realizar; se sim, o que a pessoa entende que causa isso. Completo quando se sabe se há algo travado, o quê, e a causa que a pessoa vê. Pergunta de partida: \"Imagine esta organização daqui a um ano, com o mesmo jeito de trabalhar. Tem algo importante que ela deixa de realizar?\" Se a resposta for sim, aprofunde com \"O que você entende que causa isso?\"",
    },
  },

  iniciativas: {
    nome: "Iniciativas que mudam o jogo (The Bakery)",
    abertura: [
      "Esta conversa prepara o encontro de quarta, em que o grupo vai construir as iniciativas que mudam o jogo. Quero entender o futuro que você quer para a The Bakery e o que precisa acontecer em cada pilar para chegar lá. As respostas são anônimas: o que levo são temas e padrões, nunca falas individuais.",
      "Leva cerca de 15 minutos. Responda com as suas palavras. Use papéis e áreas, não nomes. Se não tiver resposta para algum ponto, tudo bem, é só dizer.",
    ],
    uso: "As respostas, reunidas em temas, serão usadas para preparar o encontro de quarta, em que o grupo vai construir as iniciativas que mudam o jogo.",
    finalidade:
      "sócia da The Bakery, uma consultoria de inovação, antes do encontro em que o grupo vai construir as iniciativas que mudam o jogo para os pilares do planejamento de 2027.",
    imagem:
      "Ao final, o facilitador precisa enxergar, na perspectiva desta pessoa e com as palavras dela: 1) o futuro que ela quer para a The Bakery em 2029; 2) nos pilares 2 e 3, um de cada vez, por que o pilar existe para ela, onde a The Bakery estará em 3 anos se o pilar ficar no papel, até três saltos (o que precisa acontecer que hoje não acontece) e, para cada salto, como saberíamos que chegamos; 3) nos pilares 1 e 4, um de cada vez, a iniciativa que mais faria diferença em 2027 além do que o grupo já propôs, o que precisa estar funcionando bem nesse pilar para que os saltos dos pilares 2 e 3 sejam possíveis e algum salto, se a pessoa vir.",
    maxPerguntas: 20,
    contexto: {
      rotulo: "Contexto do planejamento",
      ajuda: "O que o grupo já fez e o que vem a seguir. Sem nomes.",
      instrucao: "Contexto do planejamento (escrito por quem facilita). Use para situar as perguntas e usar as palavras do grupo. Nunca apresente como verdade, nunca cite, nunca sugira respostas a partir dele",
    },
    aprofundamento:
      "Nos pilares 2 e 3 você pode fazer várias perguntas, uma por item da imagem: por que existe, se ficar no papel, cada salto, como saberíamos que chegamos e a pergunta de conferência do salto. Nos pilares 1 e 4, no máximo uma pergunta por item. Fique de olho no limite de perguntas: comece o pilar 1 até a pergunta 13 e o pilar 4 até a pergunta 16. Se o limite estiver perto, peça só o salto mais importante de cada pilar.",
    conducao: `Como conduzir esta conversa:
- Comece pelo futuro da The Bakery como um todo. Depois vá pilar a pilar, nesta ordem: pilar 2, pilar 3, pilar 1, pilar 4. Diga sempre de qual pilar estão falando, com o número e o nome (ex.: "No pilar 2, escalabilidade e eficiência do modelo operacional, ...").
- Nos pilares 2 e 3, a conversa parte do futuro, não do passado. Se a pessoa for para o que funcionou ou não em 2026, ou para "dá ou não dá", reconheça e traga de volta: "E se você olhar a partir do futuro que quer, o que precisaria acontecer?"
- Nos pilares 2 e 3, peça um salto de cada vez. Depois de cada salto, pergunte como saberíamos que chegamos. Pergunte se há outro salto até chegar a três, ou até a pessoa dizer que não tem mais.
- No pilar 2, ajude a pessoa a separar eficiência (custo, produtividade) de mudança do jeito de operar. Pergunte: "Isso deixa a The Bakery mais eficiente no que já faz ou muda o que ela é?" As duas respostas valem.
- No pilar 3, use as palavras do grupo: territórios e hipóteses. Não sugira territórios nem hipóteses.
- Para cada salto, pergunte: "Isso se alcança continuando como estamos?" Se a resposta for sim, é uma melhoria, não um salto. Ajude a pessoa a ir além uma vez; se ela não for, siga.
- Nos pilares 1 e 4, o passado ajuda: o que a empresa já sabe fazer é informação útil.
- Quando a resposta for vaga, peça um exemplo concreto: "Como isso apareceria no dia a dia?"
- Não sugira respostas, não avalie ideias e não acrescente conteúdo seu.
- Se a pessoa não tiver resposta para algum ponto, aceite e siga.`,
    primeira: {
      territorio: "futuro",
      texto: "Imagine a The Bakery em 2029. Que futuro você quer para ela? Conte com as suas palavras.",
    },
    fechamento: {
      territorio: "fortalezas",
      texto: "Para fechar, o que este grupo tem de mais forte para fazer esses saltos acontecerem?",
    },
    territorios: {
      futuro:
        "o futuro que a pessoa quer para a The Bakery em 2029, nas palavras dela. Completo quando ela descreve esse futuro de um jeito concreto.",
      pilar2:
        "pilar 2, escalabilidade e eficiência do modelo operacional. Itens: por que esse pilar existe para ela; onde a The Bakery estará em 3 anos se ele ficar no papel; até três saltos (o que precisa acontecer que hoje não acontece); para cada salto, como saberíamos que chegamos e se ele deixa a empresa mais eficiente no que já faz ou muda o jeito de operar. Completo quando há os dois primeiros itens e pelo menos um salto com como saberíamos que chegamos.",
      pilar3:
        "pilar 3, Beyond the Core. Itens: por que esse pilar existe para ela; onde a The Bakery estará em 3 anos se ele ficar no papel; até três saltos (o que precisa acontecer que hoje não acontece); para cada salto, como saberíamos que chegamos. Use as palavras do grupo, territórios e hipóteses, sem sugerir nenhum. Completo quando há os dois primeiros itens e pelo menos um salto com como saberíamos que chegamos.",
      pilar1:
        "pilar 1, NRR e crescimento da carteira atual. Itens: além do que o grupo já propôs, a iniciativa que mais faria diferença em 2027; o que precisa estar funcionando bem nesse pilar para que os saltos dos pilares 2 e 3 sejam possíveis; algum salto, se a pessoa vir. Completo quando há os dois primeiros itens.",
      pilar4:
        "pilar 4, aquisição de novos clientes e crescimento comercial. Itens: além do que o grupo já propôs, a iniciativa que mais faria diferença em 2027; o que precisa estar funcionando bem nesse pilar para que os saltos dos pilares 2 e 3 sejam possíveis; algum salto, se a pessoa vir. Completo quando há os dois primeiros itens.",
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
