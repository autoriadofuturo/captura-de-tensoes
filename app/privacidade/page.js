export const metadata = { title: "Política de privacidade · Escuta · Autoria do Futuro" };

export default function Privacidade() {
  return (
    <main>
      <h1>Política de privacidade da Escuta</h1>
      <p className="suave">Versão de dezembro de 2026.</p>

      <div className="cartao">
        <p><b>Quem cuida dos dados</b></p>
        <p>A Escuta é conduzida pela Autoria do Futuro, nome fantasia da Regenera Consultoria e Treinamento Profissional Ltda. (CNPJ 27.028.619/0001-60), empresa que responde pelo tratamento das informações. Contato: contato@autoriadofuturo.com.br.</p>
      </div>

      <div className="cartao">
        <p><b>Para que serve</b></p>
        <p>Entender, de forma anônima, como as pessoas de uma organização veem o trabalho e a coordenação entre elas, para preparar um encontro ou uma etapa do trabalho com essa organização. A finalidade específica de cada escuta aparece no fim da conversa.</p>
      </div>

      <div className="cartao">
        <p><b>O que é guardado e o que não é</b></p>
        <p>Há dois jeitos de entrar numa escuta. A organização que contratou a escuta definiu, no momento da contratação, qual deles seria usado.</p>
        <p><b>Entrada direta pelo link.</b> Não pedimos e-mail nem nenhum dado seu. Ao começar, o seu navegador guarda uma chave para você poder parar e voltar no mesmo aparelho. Essa chave não identifica você.</p>
        <p><b>Entrada com código.</b> Você informa o e-mail de trabalho, que não é guardado: ele serve só para enviar o código de entrada. Guardamos apenas uma marca cifrada, que não permite recuperar o e-mail, para evitar respostas em duplicidade. O código e a chave de retomada não ligam você às suas respostas.</p>
        <p>Nos dois casos, não guardamos horários, só datas.</p>
        <p>Suas respostas são guardadas com os nomes de pessoas trocados por papéis (por exemplo, "a pessoa da Operação").</p>
        <p>Se você usar o microfone, o áudio é transformado em texto na hora e não é guardado.</p>
      </div>

      <div className="cartao">
        <p><b>Quem vê</b></p>
        <p>Ninguém da sua organização vê respostas individuais. A organização recebe só a análise, com temas e padrões, e nenhum grupo com menos de 5 pessoas aparece separado.</p>
      </div>

      <div className="cartao">
        <p><b>Serviços usados</b></p>
        <p>As respostas ficam em banco de dados no Brasil (Supabase, São Paulo). O site é hospedado pela Netlify. Para conduzir a conversa e transcrever a fala, o texto e o áudio passam pelos serviços de inteligência artificial da Anthropic e da OpenAI, nos Estados Unidos. Esses serviços processam os dados só para responder, guardam por prazo limitado conforme as próprias políticas, e não os usam para treinar seus modelos.</p>
      </div>

      <div className="cartao">
        <p><b>Por quanto tempo</b></p>
        <p>As respostas são apagadas depois que a análise é entregue à organização.</p>
      </div>

      <div className="cartao">
        <p><b>Seus direitos</b></p>
        <p>Participar é voluntário. Você pode parar a qualquer momento, pular perguntas e reescrever respostas antes de concluir. No fim, pode baixar uma cópia das suas respostas.</p>
        <p>Como não guardamos quem respondeu o quê, não conseguimos localizar as respostas de uma pessoa depois que a conversa é concluída. Para dúvidas sobre seus dados, escreva para contato@autoriadofuturo.com.br.</p>
      </div>
    </main>
  );
}
