"use client";
import { useEffect, useRef, useState } from "react";

async function chamar(caminho, corpo) {
  const r = await fetch(caminho, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.erro || "Algo deu errado. Tente de novo.");
  return d;
}

function Microfone({ texto, setTexto }) {
  const [suportado, setSuportado] = useState(false);
  const [ouvindo, setOuvindo] = useState(false);
  const [aviso, setAviso] = useState("");
  const rec = useRef(null);
  const base = useRef("");
  const textoAtual = useRef(texto);
  textoAtual.current = texto;
  useEffect(() => {
    const R = typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);
    if (!R) return;
    const r = new R();
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
    r.lang = "pt-BR";
    r.continuous = !ios; // no iPhone, a escuta contínua falha; cada toque grava uma fala
    r.interimResults = true;
    r.onresult = (e) => {
      let falado = "";
      for (let i = 0; i < e.results.length; i++) falado += e.results[i][0].transcript;
      setTexto((base.current ? base.current + " " : "") + falado.trim());
    };
    r.onend = () => setOuvindo(false);
    r.onerror = (e) => {
      setOuvindo(false);
      if (e.error === "not-allowed") setAviso("Permita o uso do microfone nas configurações do navegador.");
      else if (e.error === "service-not-allowed") setAviso("No iPhone, ative o Ditado em Ajustes > Geral > Teclado.");
      else if (e.error !== "no-speech" && e.error !== "aborted") setAviso("O microfone não funcionou agora. Você pode escrever.");
    };
    rec.current = r;
    setSuportado(true);
  }, [setTexto]);
  if (!suportado) return null;
  return (
    <>
      <button type="button" className={`mic ${ouvindo ? "ouvindo" : ""}`} aria-label={ouvindo ? "Parar de ouvir" : "Falar"}
        onClick={() => {
          setAviso("");
          if (ouvindo) { rec.current.stop(); return; }
          base.current = textoAtual.current.trim();
          try { rec.current.start(); setOuvindo(true); } catch { setAviso("Toque de novo para falar."); }
        }}>
        {ouvindo ? "■ Parar" : "🎤 Falar"}
      </button>
      {aviso && <p className="erro" style={{ width: "100%" }}>{aviso}</p>}
    </>
  );
}

export default function Conversa({ link }) {
  const [fase, setFase] = useState("carregando");
  const [org, setOrg] = useState("");
  const [recortes, setRecortes] = useState([]);
  const [turnos, setTurnos] = useState([]);
  const [email, setEmail] = useState("");
  const [codigo, setCodigo] = useState("");
  const [codigoTeste, setCodigoTeste] = useState("");
  const [chave, setChave] = useState("");
  const [chaveDigitada, setChaveDigitada] = useState("");
  const [texto, setTexto] = useState("");
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const fim = useRef(null);

  function aplicar(d) {
    setOrg(d.organizacao || "");
    if (d.recortes) setRecortes(d.recortes);
    if (!d.sessao) { setFase(d.estado === "aberta" ? "abertura" : "fechada"); return; }
    setTurnos(d.sessao.turnos);
    if (d.sessao.estado === "concluida") setFase("concluida");
    else if (!d.sessao.recorte_escolhido) setFase("lugar");
    else setFase("conversa");
  }

  async function acao(fn) {
    setErro(""); setOcupado(true);
    try { await fn(); } catch (e) { setErro(e.message); } finally { setOcupado(false); }
  }

  useEffect(() => { acao(async () => aplicar(await chamar("/api/sessao", { link }))); }, [link]);
  useEffect(() => { fim.current?.scrollIntoView({ behavior: "smooth" }); }, [turnos, fase]);


  if (fase === "carregando") return <main><p className="suave">Carregando…</p></main>;
  if (fase === "fechada") return <main><h1>{org || "Escuta"}</h1><p>Esta escuta não está aberta no momento.</p></main>;

  if (fase === "abertura") return (
    <main>
      <h1>Escuta · {org}</h1>
      <div className="cartao">
        <p>Antes do nosso encontro, quero entender o que está vivo para cada pessoa. As respostas são anônimas: o que levo são temas e padrões, nunca falas individuais.</p>
        <p>Descreva o que você vê e ouve, não só a sua opinião. Em vez de &quot;falta comunicação&quot;, algo como &quot;os projetos chegam à operação sem o que foi combinado com o cliente&quot;. Use papéis e áreas, não nomes.</p>
        <p className="suave">Leva cerca de 20 minutos. Você pode parar e voltar depois.</p>
      </div>
      <div className="cartao">
        <p><b>Para começar, informe o seu e-mail de trabalho.</b></p>
        <p className="suave">Ele não é guardado. Serve só para enviar um código de entrada e evitar respostas em duplicidade. O código não liga você às suas respostas.</p>
        <input type="email" inputMode="email" autoComplete="email" placeholder="seu.nome@empresa.com.br" value={email} onChange={(e) => setEmail(e.target.value)} />
        <div className="linha">
          <button disabled={ocupado || !email} onClick={() => acao(async () => {
            const d = await chamar("/api/ingresso", { link, email });
            if (d.codigo_teste) setCodigoTeste(d.codigo_teste);
            setFase("codigo");
          })}>Receber código</button>
        </div>
        {erro && <p className="erro">{erro}</p>}
      </div>
      <div className="cartao">
        <p><b>Já começou antes?</b> Digite a sua chave para voltar.</p>
        <input placeholder="Ex.: LUA-PEDRA-RIO-42" value={chaveDigitada} onChange={(e) => setChaveDigitada(e.target.value.toUpperCase())} />
        <div className="linha">
          <button className="secundario" disabled={ocupado || !chaveDigitada} onClick={() => acao(async () => {
            const d = await chamar("/api/sessao", { link, chave: chaveDigitada.trim() });
            if (!d.sessao) throw new Error("Chave não encontrada. Confira as palavras e o número.");
            aplicar(d);
          })}>Voltar à conversa</button>
        </div>
      </div>
    </main>
  );

  if (fase === "codigo") return (
    <main>
      <h1>Digite o código</h1>
      <div className="cartao">
        <p>Enviamos um código para o seu e-mail. Ele vale para uma única entrada.</p>
        {codigoTeste && <p className="suave">Modo de teste: o seu código é <b>{codigoTeste}</b></p>}
        <input placeholder="XXXX-XXXX" value={codigo} onChange={(e) => setCodigo(e.target.value.toUpperCase())} />
        <div className="linha">
          <button disabled={ocupado || !codigo} onClick={() => acao(async () => {
            const d = await chamar("/api/entrar", { link, codigo });
            setChave(d.chave); setFase("chave");
          })}>Entrar</button>
        </div>
        {erro && <p className="erro">{erro}</p>}
      </div>
    </main>
  );

  if (fase === "chave") return (
    <main>
      <h1>Sua chave para voltar</h1>
      <div className="chave">{chave}</div>
      <p>Anote ou tire um print. Neste celular você volta sem precisar dela. Em outro aparelho, é só digitar a chave.</p>
      <p className="suave">Ninguém mais tem essa chave, nem nós. Se você perder a chave, pode pedir um novo código uma única vez e recomeçar do zero.</p>
      <div className="linha"><button onClick={() => acao(async () => aplicar(await chamar("/api/sessao", { link })))}>Anotei, continuar</button></div>
    </main>
  );

  if (fase === "lugar") return (
    <main>
      <h1>De onde você fala?</h1>
      <p className="suave">Escolha o lugar que melhor descreve o seu papel. As opções foram montadas para que nenhum grupo tenha menos de 5 pessoas.</p>
      {recortes.map((r) => (
        <button key={r.id} className="opcao" disabled={ocupado}
          onClick={() => acao(async () => aplicar(await chamar("/api/sessao", { link, recorte_id: r.id })))}>{r.rotulo}</button>
      ))}
      {erro && <p className="erro">{erro}</p>}
    </main>
  );

  if (fase === "concluida") return (
    <main>
      <h1>Obrigado</h1>
      <p>Sua conversa foi registrada. O que você trouxe entra como tema e padrão, nunca como fala individual.</p>
    </main>
  );

  const aberta = turnos.length && !turnos[turnos.length - 1].resposta;
  return (
    <main>
      <h1>Escuta · {org}</h1>
      {turnos.map((t) => (
        <div key={t.ordem}>
          <div className="pergunta">{t.pergunta}</div>
          {t.resposta && <div className="resposta">{t.resposta}</div>}
        </div>
      ))}
      {ocupado && <p className="pergunta suave">Lendo a sua resposta…</p>}
      <div ref={fim} />
      {aberta ? (
        <div className="rodape"><div className="dentro">
          <textarea placeholder="Escreva aqui, ou toque no microfone e fale." value={texto} onChange={(e) => setTexto(e.target.value)} />
          <div className="linha">
            <Microfone texto={texto} setTexto={setTexto} />
            <button style={{ flex: 1 }} disabled={ocupado || !texto.trim()} onClick={() => acao(async () => {
              const d = await chamar("/api/responder", { resposta: texto });
              setTexto("");
              if (d.concluida) { setFase("concluida"); return; }
              aplicar(await chamar("/api/sessao", { link }));
            })}>Enviar</button>
          </div>
          {erro && <p className="erro">{erro}</p>}
        </div></div>
      ) : null}
    </main>
  );
}
