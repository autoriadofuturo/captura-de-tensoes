"use client";
import { useEffect, useRef, useState } from "react";
import { faseDaSessao, JANELA_S } from "@/lib/sala";

const novoId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

function relogio(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
const dataBr = (d) => (d ? d.split("-").reverse().join("/") : "sem data");
const vazio = { situacao_desejada: "", itens: [], responsavel: "", prazo_situacao: "" };

export default function Sala({ link }) {
  const [s, setS] = useState(null);           // estado vindo do servidor
  const [r, setR] = useState(vazio);          // rascunho do grupo (fica também no aparelho)
  const [tela, setTela] = useState(1);
  const [item, setItem] = useState(0);        // item na tela 4
  const [pergunta, setPergunta] = useState("");
  const [abrirPergunta, setAbrirPergunta] = useState(false);
  const [ocupado, setOcupado] = useState("");
  const [erro, setErro] = useState("");
  const [pendente, setPendente] = useState(false);
  const [agora, setAgora] = useState(Date.now());
  const token = useRef("");
  const desvio = useRef(0);
  const chave = useRef("");                   // identifica o trabalho atual (rodada + código)
  const ultimoEnvio = useRef("");
  const fechouRef = useRef(false);

  const chamar = async (corpo) => {
    const resp = await fetch("/api/sala", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ link, token: token.current, ...corpo }) });
    const d = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error(d.erro || "Algo deu errado.");
    return d;
  };

  function aplicar(d) {
    desvio.current = new Date(d.agora).getTime() - Date.now();
    setS(d);
    const k = d.rodada && d.situacao ? `${d.rodada.numero}:${d.situacao.codigo}` : "";
    if (k !== chave.current) {
      // Trabalho novo (ou rodada nova): carrega o que estiver no aparelho ou no servidor.
      chave.current = k;
      fechouRef.current = false;
      if (d.trabalho) {
        const local = JSON.parse(localStorage.getItem(`sala_rasc_${link}_${k}`) || "null");
        const srv = { situacao_desejada: d.trabalho.situacao_desejada, itens: d.trabalho.itens, responsavel: d.trabalho.responsavel, prazo_situacao: d.trabalho.prazo_situacao };
        const base = local && local.salvo === false ? { ...srv, ...local.r } : srv;
        // Devoluções da IA sempre vêm do servidor.
        base.itens = (base.itens || []).map((i) => { const x = d.trabalho.itens.find((y) => y.id === i.id); return x ? { ...i, devolucao_ia: x.devolucao_ia, pergunta_ia: x.pergunta_ia, devolvido: x.devolvido } : i; });
        setR(base);
        ultimoEnvio.current = JSON.stringify({ ...srv, etapa: d.trabalho.status === "enviado" ? 6 : d.trabalho.entendeu || d.trabalho.etapa > 1 ? Math.max(2, d.trabalho.etapa) : 1 });
        const etapaSrv = d.trabalho.status === "enviado" ? 6 : d.trabalho.entendeu || d.trabalho.etapa > 1 ? Math.max(2, d.trabalho.etapa) : 1;
        const etapa = local && local.salvo === false && local.tela > etapaSrv && etapaSrv > 1 ? Math.min(6, local.tela) : etapaSrv;
        setTela(etapa); setItem(0);
      } else { setR(vazio); setTela(1); }
      setAbrirPergunta(false); setPergunta("");
    } else if (d.trabalho) {
      setR((atual) => ({ ...atual, itens: atual.itens.map((i) => { const x = d.trabalho.itens.find((y) => y.id === i.id); return x ? { ...i, devolucao_ia: x.devolucao_ia, pergunta_ia: x.pergunta_ia, devolvido: x.devolvido } : i; }) }));
    }
  }

  async function agir(acao, extra = {}, rotulo = acao) {
    setErro(""); setOcupado(rotulo);
    try { const d = await chamar({ acao, ...extra }); aplicar(d); if (d.aviso) setErro(d.aviso); return d; }
    catch (e) { setErro(e.message); }
    finally { setOcupado(""); }
  }

  // Token do aparelho: permite retomar se a página for recarregada.
  useEffect(() => {
    let t = localStorage.getItem(`sala_token_${link}`);
    if (!t) { t = (crypto.randomUUID?.() || novoId() + novoId() + novoId()); localStorage.setItem(`sala_token_${link}`, t); }
    token.current = t;
    chamar({ acao: "estado" }).then(aplicar).catch((e) => setErro(e.message));
    const p = setInterval(() => { chamar({ acao: "estado" }).then(aplicar).catch(() => {}); }, 4000);
    const q = setInterval(() => setAgora(Date.now()), 250);
    return () => { clearInterval(p); clearInterval(q); };
  }, []);

  // Gravação automática: guarda no aparelho na hora e envia ao servidor 1 segundo depois da última mudança.
  const etapaAtual = tela;
  useEffect(() => {
    if (!s?.trabalho || s.trabalho.status === "enviado" || !chave.current) return;
    const atual = JSON.stringify({ situacao_desejada: r.situacao_desejada, itens: r.itens, responsavel: r.responsavel, prazo_situacao: r.prazo_situacao, etapa: tela });
    if (atual === ultimoEnvio.current) return;
    localStorage.setItem(`sala_rasc_${link}_${chave.current}`, JSON.stringify({ salvo: false, r, tela }));
    const t = setTimeout(() => gravar(), 1000);
    return () => clearTimeout(t);
  }, [r, tela]);

  async function gravar(acao = "salvar") {
    if (!s?.trabalho) return;
    const corpo = { situacao_desejada: r.situacao_desejada, itens: r.itens, responsavel: r.responsavel, prazo_situacao: r.prazo_situacao };
    try {
      const d = await chamar({ acao, etapa: etapaAtual, ...corpo });
      ultimoEnvio.current = JSON.stringify({ ...corpo, etapa: etapaAtual });
      localStorage.setItem(`sala_rasc_${link}_${chave.current}`, JSON.stringify({ salvo: true, r }));
      setPendente(false);
      aplicar(d);
      if (d.aviso && acao === "enviar") setErro(d.aviso);
      return d;
    } catch {
      setPendente(true);
    }
  }
  // Sem conexão: tenta de novo a cada 5 segundos.
  useEffect(() => { if (!pendente) return; const t = setInterval(() => gravar(), 5000); return () => clearInterval(t); }, [pendente, r]);

  // Cronômetro local, sincronizado pelo fim que vem do servidor.
  const agoraServ = agora + desvio.current;
  const rodada = s?.rodada;
  const sessaoLocal = s?.sessao;
  const fase = rodada ? faseDaSessao({ status: "aberta", termina_em: rodada.termina_em }, sessaoLocal, agoraServ) : "sem_rodada";
  const fim = rodada ? Math.max(new Date(rodada.termina_em).getTime(), sessaoLocal?.extensao_ate ? new Date(sessaoLocal.extensao_ate).getTime() : 0) : 0;
  const restante = fim - agoraServ;
  const janelaRestante = rodada ? new Date(rodada.termina_em).getTime() + JANELA_S * 1000 - agoraServ : 0;

  // Ao zerar: grava o que está escrito. Ao encerrar: grava de novo e mostra "Registrado".
  useEffect(() => {
    if (!s?.trabalho || s.trabalho.status === "enviado") return;
    if ((fase === "janela" || fase === "encerrada") && !fechouRef.current) { fechouRef.current = fase === "encerrada"; gravar(); }
  }, [fase]);

  const enviado = s?.trabalho?.status === "enviado";
  const itensValidos = r.itens.filter((i) => (i.texto_final || "").trim());

  function mudarItem(id, campo, valor) { setR({ ...r, itens: r.itens.map((i) => (i.id === id ? { ...i, [campo]: valor } : i)) }); }
  function mudarDest(id, k, campo, valor) {
    setR({ ...r, itens: r.itens.map((i) => (i.id === id ? { ...i, destinatarios: (i.destinatarios || []).map((d, j) => (j === k ? { ...d, [campo]: valor } : d)) } : i)) });
  }
  function addDest(id) { setR({ ...r, itens: r.itens.map((i) => (i.id === id ? { ...i, destinatarios: [...(i.destinatarios || []), { nome: "", papel: null }] } : i)) }); }
  function tirarDest(id, k) { setR({ ...r, itens: r.itens.map((i) => (i.id === id ? { ...i, destinatarios: (i.destinatarios || []).filter((_, j) => j !== k) } : i)) }); }

  function faltaNoItem(i) {
    const dests = (i.destinatarios || []).filter((d) => d.nome.trim());
    if (!i.tipo) return "Escolham se é pedido ou proposta.";
    if (!dests.length) return i.tipo === "pedido" ? "Digam para quem é o pedido." : "Digam com quem a proposta precisa ser alinhada ou consentida.";
    if (i.tipo === "pedido" && !(i.condicao || "").trim()) return "Digam como vão saber que está pronto.";
    if (i.tipo === "pedido" && !i.prazo) return "Digam até quando.";
    if (i.tipo === "proposta" && dests.some((d) => !d.papel)) return "Para cada nome, escolham: precisa dizer sim ou precisa ser alinhado.";
    return "";
  }

  // ---------- Telas ----------
  if (!s) return <main className="sala"><p className="suave">{erro || "Carregando…"}</p></main>;

  if (s.encerrado) return <main className="sala"><h1>Dinâmica encerrada</h1><p>Obrigado. O facilitador vai apresentar a tabela com tudo o que foi combinado.</p></main>;

  const topo = rodada && (
    <div className={`sala-topo ${fase === "correndo" && restante <= 120000 ? "alerta" : ""} ${fase === "extra" ? "extra" : ""}`}>
      <div>
        <p className="sala-rodada">Rodada {rodada.numero}{s.situacao ? ` · ${s.situacao.codigo}` : ""}</p>
        {s.situacao && <p className="sala-titulo">{s.situacao.titulo}</p>}
      </div>
      <div className="sala-relogio">
        {fase === "extra" && <span className="sala-extra">Tempo extra</span>}
        <b>{relogio(restante)}</b>
      </div>
    </div>
  );
  const aviso2 = fase === "correndo" && restante <= 120000 && restante > 0 && !enviado ? <p className="sala-aviso">Faltam 2 minutos.</p> : null;
  const rodape = (
    <>
      {pendente && <p className="sala-aviso">Sem conexão. O que vocês escreveram está guardado neste aparelho e vai ser enviado quando a conexão voltar.</p>}
      {erro && <p className="erro">{erro}</p>}
    </>
  );

  if (!rodada) return (
    <main className="sala">
      <p className="painel-titulo">{s.encontro?.cliente}</p>
      <h1>{s.encontro?.nome}</h1>
      <div className="cartao"><p style={{ margin: 0 }}><b>Aguarde. A rodada ainda não começou.</b></p><p className="suave" style={{ margin: "6px 0 0" }}>Esta tela se atualiza sozinha quando a rodada abrir.</p></div>
      {rodape}
    </main>
  );

  // Fim do tempo: janela para pedir mais 1 minuto.
  if (fase === "janela" && !enviado && s.trabalho) return (
    <main className="sala">{topo}
      <div className="sala-janela">
        <p><b>O tempo acabou. Estou registrando até onde vocês chegaram.</b></p>
        <button disabled={Boolean(ocupado)} onClick={() => agir("extensao", {}, "extensao")}>Pedir mais 1 minuto para concluir</button>
        <p className="suave" style={{ marginTop: 10 }}>Vocês têm {Math.max(0, Math.ceil(janelaRestante / 1000))} segundos para pedir. Só uma vez por rodada.</p>
      </div>
      {rodape}
    </main>
  );

  if (fase === "encerrada" || (fase === "janela" && !s.trabalho)) return (
    <main className="sala">{topo}
      <div className="cartao"><p style={{ margin: 0 }}><b>{s.trabalho && !enviado ? "Registrado. Aguardem a próxima rodada." : "O tempo desta rodada acabou. Aguardem a próxima rodada."}</b></p></div>
      {rodape}
    </main>
  );

  if (enviado) return (
    <main className="sala">{topo}
      <div className="cartao"><p style={{ margin: 0 }}><b>Enviado. Aguardem a próxima rodada.</b></p></div>
      {rodape}
    </main>
  );

  // Tela 1 sem situação ainda.
  if (!s.trabalho) return (
    <main className="sala">{topo}{aviso2}
      <p className="painel-titulo" style={{ marginTop: 16 }}>{s.encontro?.nome}</p>
      <h1>Rodada {rodada.numero}</h1>
      {s.fila_vazia
        ? <div className="cartao"><p style={{ margin: 0 }}><b>Não há mais situações disponíveis. Avisem o facilitador.</b></p></div>
        : <div className="linha"><button className="grande" disabled={Boolean(ocupado)} onClick={() => agir("receber", {}, "receber")}>{ocupado === "receber" ? "Recebendo…" : "Receber situação"}</button></div>}
      {rodape}
    </main>
  );

  const t = s.trabalho;
  const voltar = (n) => <button className="secundario" onClick={() => { setTela(n); window.scrollTo(0, 0); }}>Voltar</button>;
  const ir = (n) => { setTela(n); setErro(""); window.scrollTo(0, 0); };

  // ---------- Tela 1 · Situação ----------
  if (tela === 1) {
    const perguntou = Boolean(t.pergunta_entendimento);
    return (
      <main className="sala">{topo}{aviso2}
        <div className="cartao sala-situacao">
          <p className="painel-titulo">{s.situacao.codigo}</p>
          <h2>{s.situacao.titulo}</h2>
          <p style={{ whiteSpace: "pre-wrap" }}>{s.situacao.descricao}</p>
        </div>
        {!perguntou && !abrirPergunta && (<>
          <p className="sala-pergunta">Vocês entenderam o que acontece nessa situação?</p>
          <button className="opcao" disabled={Boolean(ocupado)} onClick={async () => { await agir("entendemos", {}, "entendemos"); ir(2); }}>Sim, entendemos</button>
          <button className="opcao" onClick={() => setAbrirPergunta(true)}>Não entendemos: fazer uma pergunta de entendimento</button>
        </>)}
        {!perguntou && abrirPergunta && (<>
          <p className="sala-pergunta">Qual é a pergunta de vocês?</p>
          <p className="suave">Vocês podem fazer uma pergunta só. Depois da resposta, podem seguir com esta situação ou pedir outra.</p>
          <textarea value={pergunta} onChange={(e) => setPergunta(e.target.value)} maxLength={600} />
          <div className="linha">
            <button className="secundario" onClick={() => setAbrirPergunta(false)}>Voltar</button>
            <button disabled={Boolean(ocupado) || pergunta.trim().length < 3} onClick={() => agir("perguntar", { pergunta }, "perguntar")}>Enviar</button>
          </div>
        </>)}
        {ocupado === "perguntar" && <div className="lendo"><span className="ponto" /><span className="ponto" /><span className="ponto" /><span>Lendo a situação…</span></div>}
        {perguntou && (<>
          <div className="resposta">{t.pergunta_entendimento}</div>
          {t.resposta_entendimento ? (<>
            <div className="pergunta">{t.resposta_entendimento}</div>
            <div className="linha">
              <button disabled={Boolean(ocupado)} onClick={async () => { await agir("seguir", {}, "seguir"); ir(2); }}>Seguir com esta situação</button>
              <button className="secundario" disabled={Boolean(ocupado)} onClick={() => { if (window.confirm("A situação atual vai para aprofundamento. Confirmar?")) agir("trocar", {}, "trocar"); }}>Pedir outra situação</button>
            </div>
          </>) : ocupado !== "perguntar" && <p className="suave">Aguardando a resposta…</p>}
        </>)}
        {rodape}
      </main>
    );
  }

  // ---------- Tela 2 · Situação desejada ----------
  if (tela === 2) return (
    <main className="sala">{topo}{aviso2}
      <p className="sala-pergunta">Como seria se isso funcionasse?</p>
      <p className="suave">Descrevam a situação desejada, como alguém veria acontecendo.</p>
      <textarea className="grande" value={r.situacao_desejada} onChange={(e) => setR({ ...r, situacao_desejada: e.target.value })} maxLength={3000} />
      <div className="linha">
        {voltar(1)}
        <button disabled={!r.situacao_desejada.trim()} onClick={() => { if (!r.itens.length) setR({ ...r, itens: [{ id: novoId(), texto_final: "", tipo: null, destinatarios: [], condicao: "", prazo: "" }] }); ir(3); }}>Continuar</button>
      </div>
      {rodape}
    </main>
  );

  // ---------- Tela 3 · O que precisa acontecer ----------
  if (tela === 3) {
    const semTipo = itensValidos.some((i) => !i.tipo);
    return (
      <main className="sala">{topo}{aviso2}
        <p className="sala-pergunta">O que precisa acontecer para que a situação desejada aconteça?</p>
        <p className="suave">Um item por vez. Até {s.max_itens || 5}.</p>
        {r.itens.map((i, k) => (
          <div key={i.id} className="cartao">
            <p className="painel-titulo">Item {k + 1}</p>
            <textarea value={i.texto_final || ""} onChange={(e) => mudarItem(i.id, "texto_final", e.target.value)} maxLength={2000} />
            {!i.devolvido && (
              <div className="linha">
                <button className="secundario" disabled={Boolean(ocupado) || (i.texto_final || "").trim().length < 3} onClick={() => agir("devolver", { item_id: i.id, texto: i.texto_final, itens: r.itens, situacao_desejada: r.situacao_desejada }, `devolver-${i.id}`)}>{ocupado === `devolver-${i.id}` ? "Lendo…" : "Ver como isso soa"}</button>
                {r.itens.length > 1 && !(i.texto_final || "").trim() && <button className="secundario" onClick={() => setR({ ...r, itens: r.itens.filter((x) => x.id !== i.id) })}>Tirar</button>}
              </div>
            )}
            {i.devolvido && <div className="pergunta">{i.devolucao_ia} {i.pergunta_ia}</div>}
            <div className="escolha">
              <button className={i.tipo === "pedido" ? "marcado" : "secundario"} onClick={() => mudarItem(i.id, "tipo", "pedido")}>É um pedido</button>
              <button className={i.tipo === "proposta" ? "marcado" : "secundario"} onClick={() => mudarItem(i.id, "tipo", "proposta")}>É uma proposta</button>
            </div>
          </div>
        ))}
        {r.itens.length < (s.max_itens || 5) && <button className="secundario" onClick={() => setR({ ...r, itens: [...r.itens, { id: novoId(), texto_final: "", tipo: null, destinatarios: [], condicao: "", prazo: "" }] })}>Adicionar outro</button>}
        {semTipo && <p className="suave" style={{ marginTop: 10 }}>Para continuar, escolham se cada item é pedido ou proposta.</p>}
        <div className="linha">
          {voltar(2)}
          <button disabled={!itensValidos.length || semTipo} onClick={() => { setR({ ...r, itens: itensValidos.map((i) => (i.destinatarios?.length ? i : { ...i, destinatarios: [{ nome: "", papel: null }] })) }); setItem(0); ir(4); }}>Continuar</button>
        </div>
        {rodape}
      </main>
    );
  }

  // ---------- Tela 4 · Detalhe de cada item ----------
  if (tela === 4) {
    const i = itensValidos[item];
    if (!i) return (<main className="sala">{topo}<div className="linha"><button onClick={() => ir(itensValidos.length ? 5 : 3)}>Continuar</button></div></main>);
    const dests = i.destinatarios || [];
    const falta = faltaNoItem(i);
    return (
      <main className="sala">{topo}{aviso2}
        <p className="painel-titulo" style={{ marginTop: 16 }}>Item {item + 1} de {itensValidos.length} · {i.tipo}</p>
        <div className="resposta" style={{ marginLeft: 0 }}>{i.texto_final}</div>
        <p className="sala-pergunta">{i.tipo === "pedido" ? "Para quem é o pedido?" : "Com quem essa proposta precisa ser alinhada ou consentida?"}</p>
        <p className="suave">Escrevam o nome da pessoa, a área ou o grupo. Pode ser mais de um.</p>
        {dests.map((d, k) => (
          <div key={k} className="dest">
            <div className="dest-linha">
              <input value={d.nome} placeholder="Nome, área ou grupo" onChange={(e) => mudarDest(i.id, k, "nome", e.target.value)} />
              {dests.length > 1 && <button className="secundario" onClick={() => tirarDest(i.id, k)}>Tirar</button>}
            </div>
            {i.tipo === "proposta" && (
              <div className="escolha">
                <button className={d.papel === "consentir" ? "marcado" : "secundario"} onClick={() => mudarDest(i.id, k, "papel", "consentir")}>Precisa dizer sim</button>
                <button className={d.papel === "alinhar" ? "marcado" : "secundario"} onClick={() => mudarDest(i.id, k, "papel", "alinhar")}>Precisa ser alinhado</button>
              </div>
            )}
          </div>
        ))}
        <button className="secundario" onClick={() => addDest(i.id)}>Adicionar outro nome</button>
        {i.tipo === "pedido" && (<>
          <p className="sala-pergunta">Como vocês vão saber que está pronto?</p>
          <textarea value={i.condicao || ""} onChange={(e) => mudarItem(i.id, "condicao", e.target.value)} maxLength={1000} />
        </>)}
        <p className="sala-pergunta">Até quando?{i.tipo === "proposta" ? " (opcional)" : ""}</p>
        <input type="date" value={i.prazo || ""} onChange={(e) => mudarItem(i.id, "prazo", e.target.value)} />
        {falta && <p className="suave" style={{ marginTop: 10 }}>{falta}</p>}
        <div className="linha">
          <button className="secundario" onClick={() => { if (item > 0) { setItem(item - 1); window.scrollTo(0, 0); } else ir(3); }}>Voltar</button>
          <button disabled={Boolean(falta)} onClick={() => { if (item < itensValidos.length - 1) { setItem(item + 1); window.scrollTo(0, 0); } else ir(5); }}>Continuar</button>
        </div>
        {rodape}
      </main>
    );
  }

  // ---------- Tela 5 · Responsável e prazo ----------
  if (tela === 5) return (
    <main className="sala">{topo}{aviso2}
      <p className="sala-pergunta">Quem do grupo de liderança segue com esta situação até ela acontecer?</p>
      <p className="suave">Se for alguém que não está no seu grupo, a pessoa vai responder se aceita na apresentação da tabela.</p>
      <input value={r.responsavel} placeholder="Nome" onChange={(e) => setR({ ...r, responsavel: e.target.value })} maxLength={200} />
      <p className="sala-pergunta">Até quando a situação deve estar encaminhada?</p>
      <input type="date" value={r.prazo_situacao} onChange={(e) => setR({ ...r, prazo_situacao: e.target.value })} />
      <div className="linha">
        <button className="secundario" onClick={() => { setItem(Math.max(0, itensValidos.length - 1)); ir(4); }}>Voltar</button>
        <button disabled={!r.responsavel.trim() || !r.prazo_situacao} onClick={() => ir(6)}>Continuar</button>
      </div>
      {rodape}
    </main>
  );

  // ---------- Tela 6 · Revisão e envio ----------
  const pendencias = itensValidos.map(faltaNoItem).filter(Boolean);
  return (
    <main className="sala">{topo}{aviso2}
      <h1 style={{ marginTop: 18 }}>Revisão</h1>
      <div className="cartao">
        <p className="painel-titulo">Situação</p>
        <p><b>{s.situacao.codigo} · {s.situacao.titulo}</b></p>
      </div>
      <div className="cartao">
        <p className="painel-titulo">Situação desejada</p>
        <p style={{ whiteSpace: "pre-wrap" }}>{r.situacao_desejada}</p>
        <button className="mini secundario" onClick={() => ir(2)}>Editar</button>
      </div>
      {itensValidos.map((i, k) => (
        <div key={i.id} className="cartao">
          <p className="painel-titulo">Item {k + 1} · {i.tipo || "tipo não definido"}</p>
          <p>{i.texto_final}</p>
          <p className="suave" style={{ margin: 0 }}>
            {i.tipo === "pedido" ? "Para: " : "Com: "}
            {(i.destinatarios || []).filter((d) => d.nome.trim()).map((d) => `${d.nome}${i.tipo === "proposta" && d.papel ? ` (${d.papel === "consentir" ? "precisa dizer sim" : "precisa ser alinhado"})` : ""}`).join(", ") || "não definido"}
          </p>
          {i.tipo === "pedido" && <p className="suave" style={{ margin: 0 }}>Pronto quando: {i.condicao || "não definido"}</p>}
          <p className="suave">Até: {dataBr(i.prazo)}</p>
          <div className="linha"><button className="mini secundario" onClick={() => ir(3)}>Editar texto</button><button className="mini secundario" onClick={() => { setItem(k); ir(4); }}>Editar detalhes</button></div>
        </div>
      ))}
      <div className="cartao">
        <p className="painel-titulo">Responsável e prazo</p>
        <p>{r.responsavel || "não definido"} · até {dataBr(r.prazo_situacao)}</p>
        <button className="mini secundario" onClick={() => ir(5)}>Editar</button>
      </div>
      {pendencias.length > 0 && <p className="erro">{pendencias[0]}</p>}
      <div className="linha">
        <button className="grande" disabled={Boolean(ocupado) || pendencias.length > 0 || !r.situacao_desejada.trim()} onClick={async () => { setOcupado("enviar"); await gravar("enviar"); setOcupado(""); }}>{ocupado === "enviar" ? "Enviando…" : "Enviar"}</button>
      </div>
      {rodape}
    </main>
  );
}
