"use client";
import { useEffect, useRef, useState } from "react";

async function chamar(caminho, corpo) {
  const r = await fetch(caminho, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.erro || "Algo deu errado. Tente de novo.");
  return d;
}

const LIMITE_SEGUNDOS = 180;
const SILENCIO_SEGUNDOS = 12; // desliga sozinho depois de tanto tempo sem voz

const IconeMic = () => (<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v3"/></svg>);
const IconeEnviar = () => (<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 19V5"/><path d="M6 11l6-6 6 6"/></svg>);

function Microfone({ setTexto, desativado, setAviso }) {
  const [suportado, setSuportado] = useState(false);
  const [estado, setEstado] = useState("parado"); // parado | gravando | transcrevendo
  const [segundos, setSegundos] = useState(0);
  const gravador = useRef(null);
  const pedacos = useRef([]);
  const inicio = useRef(0);
  const relogio = useRef(null);
  const ultimoSom = useRef(0);
  const motivo = useRef("");

  useEffect(() => {
    setSuportado(typeof window !== "undefined" && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== "undefined");
    return () => clearInterval(relogio.current);
  }, []);

  async function enviar(blob, duracao) {
    setEstado("transcrevendo");
    try {
      const form = new FormData();
      form.append("audio", blob, "fala");
      form.append("segundos", String(duracao));
      const r = await fetch("/api/transcrever", { method: "POST", body: form });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.erro || "Não consegui entender o áudio.");
      if (d.texto) setTexto((v) => (v.trim() ? v.trim() + " " : "") + d.texto);
    } catch (e) {
      setAviso(e.message);
    } finally {
      setEstado("parado");
    }
  }

  async function comecar() {
    setAviso("");
    try {
      const fluxo = await navigator.mediaDevices.getUserMedia({ audio: true });
      const tipo = ["audio/mp4", "audio/webm;codecs=opus", "audio/webm"].find((t) => MediaRecorder.isTypeSupported?.(t)) || "";
      const g = new MediaRecorder(fluxo, tipo ? { mimeType: tipo } : undefined);
      pedacos.current = [];
      g.ondataavailable = (e) => e.data.size && pedacos.current.push(e.data);
      g.onstop = () => {
        fluxo.getTracks().forEach((t) => t.stop());
        clearInterval(relogio.current);
        const duracao = Math.round((Date.now() - inicio.current) / 1000);
        const blob = new Blob(pedacos.current, { type: g.mimeType || tipo || "audio/webm" });
        audioCtx?.close().catch(() => {});
        document.removeEventListener("visibilitychange", aoSair);
        if (motivo.current === "silencio") {
          setAviso("O microfone desligou porque ficou em silêncio. Toque no microfone para continuar.");
          // Se não houve voz nenhuma, não envia nada (não gasta transcrição).
          if (duracao <= SILENCIO_SEGUNDOS + 1) { setEstado("parado"); return; }
        }
        if (blob.size) enviar(blob, duracao); else setEstado("parado");
      };
      // Detecta silêncio pelo volume do microfone, sem enviar nada a ninguém.
      let audioCtx = null, medidor = null;
      try {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        medidor = audioCtx.createAnalyser();
        medidor.fftSize = 1024;
        audioCtx.createMediaStreamSource(fluxo).connect(medidor);
        await audioCtx.resume();
        // Se o navegador não liberar a medição, só vale o limite de 3 minutos (nunca corta quem está falando).
        if (audioCtx.state !== "running") medidor = null;
      } catch { medidor = null; }
      const amostra = new Uint8Array(1024);
      const aoSair = () => { if (document.hidden && g.state === "recording") { motivo.current = "saiu"; g.stop(); } };
      document.addEventListener("visibilitychange", aoSair);
      motivo.current = "";
      ultimoSom.current = Date.now();
      gravador.current = g;
      inicio.current = Date.now();
      setSegundos(0);
      relogio.current = setInterval(() => {
        const s = Math.round((Date.now() - inicio.current) / 1000);
        setSegundos(s);
        if (medidor) {
          medidor.getByteTimeDomainData(amostra);
          let pico = 0;
          for (const v of amostra) pico = Math.max(pico, Math.abs(v - 128));
          if (pico > 6) ultimoSom.current = Date.now();
        }
        if (g.state !== "recording") return;
        if (s >= LIMITE_SEGUNDOS) { motivo.current = "limite"; g.stop(); }
        else if (Date.now() - ultimoSom.current > SILENCIO_SEGUNDOS * 1000) { motivo.current = "silencio"; g.stop(); }
      }, 500);
      g.start();
      setEstado("gravando");
    } catch {
      setAviso("Permita o uso do microfone quando o navegador perguntar. Se você negou antes, libere nas configurações do navegador.");
    }
  }

  if (!suportado) return null;
  const mmss = `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, "0")}`;
  return estado === "gravando" ? (
    <button type="button" className="mic ouvindo" onClick={() => gravador.current?.stop()} aria-label="Parar gravação">■ {mmss}</button>
  ) : (
    <button type="button" className="mic" disabled={desativado || estado === "transcrevendo"} onClick={comecar} aria-label="Falar em vez de escrever">
      {estado === "transcrevendo" ? <span className="mini">Transcrevendo…</span> : <IconeMic />}
    </button>
  );
}


// A caixa de texto cresce com o conteúdo (até metade da tela; depois disso, rola).
function crescer(el) {
  if (!el) return;
  el.style.height = "auto";
  el.style.height = Math.min(el.scrollHeight + 2, Math.round(window.innerHeight * 0.5)) + "px";
}

export default function Conversa({ link }) {
  const [fase, setFase] = useState("carregando");
  const [org, setOrg] = useState("");
  const [abertura, setAbertura] = useState([]);
  const [acesso, setAcesso] = useState("codigo");
  const [maxPerguntas, setMaxPerguntas] = useState(0);
  const [uso, setUso] = useState("");
  const [editando, setEditando] = useState(0);
  const [textoEdicao, setTextoEdicao] = useState("");
  const [aviso, setAviso] = useState("");
  const [avisoMic, setAvisoMic] = useState("");
  const caixa = useRef(null);
  const [recortes, setRecortes] = useState([]);
  const [turnos, setTurnos] = useState([]);
  const [email, setEmail] = useState("");
  const [codigo, setCodigo] = useState("");
  const [codigoTeste, setCodigoTeste] = useState("");
  const [emailTeste, setEmailTeste] = useState(null);
  const [chave, setChave] = useState("");
  const [chaveDigitada, setChaveDigitada] = useState("");
  const [texto, setTexto] = useState("");
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const fim = useRef(null);

  function aplicar(d) {
    setOrg(d.organizacao || "");
    if (d.abertura) setAbertura(d.abertura);
    if (d.acesso) setAcesso(d.acesso);
    if (d.max_perguntas) setMaxPerguntas(d.max_perguntas);
    if (d.uso) setUso(d.uso);
    if (d.recortes) setRecortes(d.recortes);
    if (!d.sessao) { setFase(["aberta", "rascunho"].includes(d.estado) ? "abertura" : "fechada"); return; }
    setTurnos(d.sessao.turnos);
    const ult = d.sessao.turnos[d.sessao.turnos.length - 1];
    if (d.sessao.estado === "concluida") setFase("concluida");
    else if (ult && ult.resposta && d.sessao.turnos.some((x) => x.territorio === "fortalezas" && x.resposta)) setFase("revisao");
    else if (!d.sessao.recorte_escolhido) setFase("lugar");
    else setFase("conversa");
  }

  async function acao(fn) {
    setErro(""); setOcupado(true);
    try { await fn(); } catch (e) { setErro(e.message); } finally { setOcupado(false); }
  }

  useEffect(() => { acao(async () => aplicar(await chamar("/api/sessao", { link }))); }, [link]);
  useEffect(() => { fim.current?.scrollIntoView({ behavior: "smooth" }); }, [turnos, fase]);
  useEffect(() => { crescer(caixa.current); }, [texto]);


  if (fase === "carregando") return <main><p className="suave">Carregando…</p></main>;
  if (fase === "fechada") return <main><h1>{org || "Escuta"}</h1><p>Esta escuta não está aberta no momento.</p></main>;

  if (fase === "abertura") return (
    <main>
      <h1>{org}</h1>
      <div className="cartao">
        {abertura.map((p, i) => <p key={i}>{p}</p>)}
        {maxPerguntas > 0 && <p>São no máximo {maxPerguntas} perguntas. A conversa pode terminar antes, quando o que você trouxe já for suficiente.</p>}
        <p className="suave">{acesso === "direto" ? "Você pode parar e voltar depois, neste mesmo aparelho e navegador." : "Você pode parar e voltar depois."} <a href="/privacidade" target="_blank" rel="noopener">Política de privacidade</a></p>
      </div>
      {acesso === "direto" && (
        <div className="linha">
          <button disabled={ocupado} onClick={() => acao(async () => aplicar(await chamar("/api/sessao", { link, comecar: true })))}>Começar</button>
          {erro && <p className="erro">{erro}</p>}
        </div>
      )}
      {acesso !== "direto" && (<>
      <div className="cartao">
        <p><b>Para começar, informe o seu e-mail de trabalho.</b></p>
        <p className="suave">Ele não é guardado. Serve só para enviar um código de entrada e evitar respostas em duplicidade. O código não liga você às suas respostas.</p>
        <input type="email" inputMode="email" autoComplete="email" placeholder="seu.nome@empresa.com.br" value={email} onChange={(e) => setEmail(e.target.value)} />
        <div className="linha">
          <button disabled={ocupado || !email} onClick={() => acao(async () => {
            const d = await chamar("/api/ingresso", { link, email });
            if (d.codigo_teste) { setCodigoTeste(d.codigo_teste); setEmailTeste(d.email_enviado); }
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
      </>)}
    </main>
  );

  if (fase === "codigo") return (
    <main>
      <h1>Digite o código</h1>
      <div className="cartao">
        <p>Enviamos um código para o seu e-mail. Ele vale para uma única entrada.</p>
        {codigoTeste && <p className="suave">Modo de teste: o seu código é <b>{codigoTeste}</b>. {emailTeste ? "O e-mail também foi enviado." : "O e-mail NÃO foi enviado."}</p>}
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

  // Reescrever uma resposta: nada é apagado; a IA confere a consistência e pode trazer uma pergunta de ajuste.
  function Edicao({ t }) {
    if (ocupado && editando !== t.ordem) return null;
    if (editando !== t.ordem) return (
      <button className="reescrever" onClick={() => { setEditando(t.ordem); setTextoEdicao(t.resposta); setAviso(""); }}>Reescrever resposta {t.ordem}</button>
    );
    return null;
  }
  const editor = (t) => editando === t.ordem && (
    <div className="confirmar">
      <p>Reescreva a resposta {t.ordem}. As outras respostas continuam como estão.</p>
      <textarea ref={crescer} value={textoEdicao} onChange={(e) => { setTextoEdicao(e.target.value); crescer(e.target); }} />
      <div className="linha">
        <button disabled={ocupado || !textoEdicao.trim()} onClick={() => acao(async () => {
          const d = await chamar("/api/editar", { ordem: t.ordem, resposta: textoEdicao });
          setEditando(0);
          setAviso(d.ajuste ? "Sua nova resposta trouxe um ponto novo. Há uma pergunta a mais para completar." : "Resposta atualizada.");
          aplicar(await chamar("/api/sessao", { link }));
        })}>Salvar nova resposta</button>
        <button className="secundario" disabled={ocupado} onClick={() => setEditando(0)}>Cancelar</button>
      </div>
    </div>
  );

  function baixar() {
    const linhas = turnos.filter((t) => t.resposta).map((t) => `Pergunta ${t.ordem}: ${t.pergunta}\n\nSua resposta: ${t.resposta}`);
    const conteudo = `Minhas respostas · Escuta · ${org}\n\n${linhas.join("\n\n---\n\n")}\n`;
    const url = URL.createObjectURL(new Blob([conteudo], { type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a"); a.href = url; a.download = "minhas-respostas.txt"; a.click();
    URL.revokeObjectURL(url);
  }
  const botaoBaixar = (
    <div className="cartao">
      <p><b>Quer guardar uma cópia?</b></p>
      <p className="suave">O arquivo vai direto para este aparelho, sem passar por e-mail. Não salve em computador compartilhado ou da empresa.</p>
      <button className="secundario" onClick={baixar}>Baixar minhas respostas</button>
    </div>
  );

  if (fase === "concluida") return (
    <main>
      <h1>Obrigado</h1>
      <div className="cartao">
        <p>Sua conversa foi registrada.</p>
        <p>{uso}</p>
        <p>Suas respostas são combinadas com as das outras pessoas para identificar o que é relevante para o grupo. Ninguém vê respostas individuais, nem a sua organização.</p>
        <p className="suave">As respostas são apagadas depois que a análise é entregue. A sua chave já pode ser descartada. <a href="/privacidade" target="_blank" rel="noopener">Política de privacidade</a></p>
      </div>
      {botaoBaixar}
    </main>
  );

  if (fase === "revisao") return (
    <main>
      <h1>Revise suas respostas</h1>
      <p className="suave">É assim que suas respostas ficaram registradas. Nomes de pessoas aparecem trocados por papéis. Se quiser mudar algo, toque em Reescrever: as outras respostas continuam como estão. Quando estiver tudo certo, toque em Concluir.</p>
      {turnos.map((t) => (
        <div key={t.ordem}>
          <div className="numero">Pergunta {t.ordem}</div>
          <div className="pergunta">{t.pergunta}</div>
          <div className="resposta">{t.resposta}</div>
          {t.resposta && <Edicao t={t} />}
          {editor(t)}
        </div>
      ))}
      {aviso && <p className="suave">{aviso}</p>}
      {ocupado && <div className="lendo" role="status"><span className="ponto" /><span className="ponto" /><span className="ponto" /><span>Lendo a sua resposta</span></div>}
      <div className="linha" style={{ marginTop: 20 }}>
        <button style={{ flex: 1 }} disabled={ocupado || !!editando} onClick={() => acao(async () => {
          await chamar("/api/concluir", {});
          setFase("concluida");
        })}>Concluir</button>
      </div>
      {erro && <p className="erro">{erro}</p>}
    </main>
  );

  const aberta = turnos.length && !turnos[turnos.length - 1].resposta;
  return (
    <main>
      <h1>{org}</h1>
      {turnos.map((t) => (
        <div key={t.ordem}>
          <div className="numero">Pergunta {t.ordem}{maxPerguntas ? ` de no máximo ${maxPerguntas}` : ""}</div>
          <div className="pergunta">{t.pergunta}</div>
          {t.ordem === 1 && maxPerguntas > 0 && <p className="suave" style={{ marginTop: 6 }}>A conversa pode terminar antes da pergunta {maxPerguntas}, quando o que você trouxe já for suficiente.</p>}
          {t.resposta && <div className="resposta">{t.resposta}</div>}
          {t.resposta && <Edicao t={t} />}
          {editor(t)}
        </div>
      ))}
      {aviso && <p className="suave">{aviso}</p>}
      {ocupado && (
        <div className="lendo" role="status">
          <span className="ponto" /><span className="ponto" /><span className="ponto" />
          <span>Lendo a sua resposta e preparando a próxima pergunta</span>
        </div>
      )}
      {aberta ? (
        <div className="rodape">
          <div className="compositor">
            <textarea ref={caixa} placeholder="Escreva aqui, ou toque no microfone. A fala vira texto e o áudio não é guardado." value={texto} onChange={(e) => setTexto(e.target.value)} />
            <div className="barra">
              <Microfone setTexto={setTexto} desativado={ocupado} setAviso={setAvisoMic} />
              <button className="enviar" aria-label="Enviar resposta" disabled={ocupado || !texto.trim()} onClick={() => acao(async () => {
                setAvisoMic("");
                await chamar("/api/responder", { resposta: texto });
                setTexto("");
                aplicar(await chamar("/api/sessao", { link }));
              })}><IconeEnviar /></button>
            </div>
          </div>
          {avisoMic && <p className="erro">{avisoMic}</p>}
          {erro && <p className="erro">{erro}</p>}
        </div>
      ) : null}
      <div ref={fim} />
    </main>
  );
}
