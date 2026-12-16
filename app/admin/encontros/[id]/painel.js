"use client";
import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";

async function chamar(corpo) {
  const r = await fetch("/api/admin/encontros", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.erro || "Algo deu errado.");
  return d;
}

const ESTADOS = { rascunho: "Em teste", pronto: "Pronto", em_andamento: "Em andamento", encerrado: "Encerrado" };
const STATUS_SIT = { disponivel: "disponível", em_trabalho: "em trabalho", trabalhada: "trabalhada", aprofundamento: "precisa de aprofundamento" };
const ETAPAS = ["", "1 · situação", "2 · situação desejada", "3 · o que precisa acontecer", "4 · detalhe dos itens", "5 · responsável e prazo", "6 · revisão"];

function relogio(ms) {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export default function PainelEncontro({ id }) {
  const [d, setD] = useState(null);
  const [aba, setAba] = useState("preparo");
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [form, setForm] = useState(null);
  const [tempos, setTempos] = useState([]);
  const [qr, setQr] = useState("");
  const [cheia, setCheia] = useState(false);
  const [agora, setAgora] = useState(Date.now());
  const [registros, setRegistros] = useState(null);
  const [apagar, setApagar] = useState("");
  const desvio = useRef(0);
  const csvRef = useRef(null);

  function receber(n, comForm = false) {
    desvio.current = new Date(n.agora).getTime() - Date.now();
    setD(n);
    if (comForm) {
      setForm({ cliente: n.encontro.cliente, nome: n.encontro.nome, data: n.encontro.data || "", grupos_previstos: n.encontro.grupos_previstos, reserva: n.encontro.reserva, rodadas_planejadas: n.encontro.rodadas_planejadas });
      setTempos(n.rodadas.map((r) => ({ numero: r.numero, duracao_min: r.duracao_min, status: r.status })));
    }
  }

  async function acao(corpo, comForm = false) {
    setErro(""); setAviso("");
    try {
      const n = await chamar({ id, ...corpo });
      if (n.precisa_confirmar) {
        if (window.confirm(n.precisa_confirmar)) return acao({ ...corpo, confirmar: true }, comForm);
        return;
      }
      if (n.encontros) { window.location.href = "/admin/encontros"; return; }
      receber(n, comForm);
      if (n.avisos?.length) setAviso(n.avisos.join(" "));
      return n;
    } catch (e) { setErro(e.message); }
  }

  useEffect(() => { acao({ acao: "ver" }, true); }, []);

  // Painel ao vivo: atualiza a cada 3 segundos.
  useEffect(() => {
    if (aba !== "painel") return;
    const t = setInterval(() => { chamar({ id, acao: "ver" }).then((n) => receber(n)).catch(() => {}); }, 3000);
    return () => clearInterval(t);
  }, [aba]);
  useEffect(() => { const t = setInterval(() => setAgora(Date.now()), 500); return () => clearInterval(t); }, []);

  const link = d && typeof window !== "undefined" ? `${window.location.origin}/sala/${d.encontro.link}` : "";
  useEffect(() => { if (link) QRCode.toDataURL(link, { width: 640, margin: 1, color: { dark: "#0B1A2B", light: "#FFFFFF" } }).then(setQr); }, [link]);

  if (!d) return <main><p className="suave">{erro || "Carregando…"}</p></main>;
  const e = d.encontro;
  const c = d.contadores;
  const restante = d.aberta ? new Date(d.aberta.termina_em).getTime() - (agora + desvio.current) : 0;
  const possiveisForm = form ? Math.max(0, Math.floor((c.total - (Number(form.reserva) || 0)) / Math.max(1, Number(form.grupos_previstos) || 1))) : 0;

  async function lerArquivo(ev) {
    const f = ev.target.files?.[0];
    if (!f) return;
    const texto = await f.text();
    ev.target.value = "";
    if (c.total && !window.confirm(`Isto substitui as ${c.total} situações atuais. Continuar?`)) return;
    await acao({ acao: "situacoes", csv: texto });
  }

  function mudarTempo(i, v) { setTempos(tempos.map((t, j) => (j === i ? { ...t, duracao_min: v } : t))); }
  function aplicarSeguintes(i) { setTempos(tempos.map((t, j) => (j > i && t.status === "nao_iniciada" ? { ...t, duracao_min: tempos[i].duracao_min } : t))); }
  function mudarPlanejadas(v) {
    const n = Math.max(1, Math.min(20, parseInt(v, 10) || 1));
    const nova = [];
    for (let k = 1; k <= n; k++) nova.push(tempos.find((t) => t.numero === k) || { numero: k, duracao_min: (nova[nova.length - 1] || tempos[tempos.length - 1] || { duracao_min: 20 }).duracao_min, status: "nao_iniciada" });
    setTempos(nova);
    setForm({ ...form, rodadas_planejadas: n });
  }

  return (
    <div className="largo">
      <p className="painel-titulo" style={{ marginTop: 8 }}>{e.cliente}</p>
      <h1 style={{ marginTop: 4 }}>{e.nome}</h1>
      <p className="suave">{e.data ? e.data.split("-").reverse().join("/") : "Sem data"} · <b>{ESTADOS[e.status]}</b></p>

      <div className="abas">
        {[["preparo", "Preparação"], ["painel", "Painel do dia"], ["aprofundamento", `Precisa de aprofundamento (${d.aprofundamento.length})`], ["ia", "Registro da IA"]].map(([k, r]) => (
          <button key={k} className={aba === k ? "ativa" : ""} onClick={() => { setAba(k); if (k === "ia") chamar({ id, acao: "ia" }).then((x) => setRegistros(x.registros)).catch(() => {}); }}>{r}</button>
        ))}
      </div>
      {erro && <p className="erro">{erro}</p>}
      {aviso && <p className="aviso-pedido">{aviso}</p>}

      {aba === "preparo" && form && (<>
        {e.status === "rascunho" && (
          <div className="aviso-pedido">
            <b>Em teste.</b> Você pode abrir rodadas no Painel do dia e testar pelo link no celular. Quando estiver tudo certo, toque em <b>Marcar como pronto</b>: o app apaga o que foi feito no teste, devolve as situações à fila e zera as rodadas.
            <div className="linha"><button onClick={() => { if (window.confirm("Apagar tudo o que foi feito no teste e marcar o encontro como pronto?")) acao({ acao: "pronto" }, true); }}>Marcar como pronto</button></div>
          </div>
        )}
        {e.status === "pronto" && <div className="linha"><button className="secundario" onClick={() => acao({ acao: "rascunho" }, true)}>Voltar para teste</button></div>}

        <div className="cartao">
          <p><b>Dados do encontro</b></p>
          <div className="grade3">
            <label>Empresa<input value={form.cliente} onChange={(x) => setForm({ ...form, cliente: x.target.value })} /></label>
            <label>Nome oficial<input value={form.nome} onChange={(x) => setForm({ ...form, nome: x.target.value })} /></label>
            <label>Data<input type="date" value={form.data} onChange={(x) => setForm({ ...form, data: x.target.value })} /></label>
          </div>
        </div>

        <div className="cartao">
          <p><b>Situações</b> · {c.total} carregadas, {c.disponiveis} disponíveis</p>
          <p className="suave">Um arquivo CSV (Excel: Salvar como CSV), uma linha por situação, com as colunas: <b>código; título; descrição; origem; prioridade; base de contexto</b>. A primeira linha pode ser o cabeçalho. A base de contexto só a IA lê; o grupo nunca vê.</p>
          <input ref={csvRef} type="file" accept=".csv,.txt,text/csv,text/plain" style={{ display: "none" }} onChange={lerArquivo} />
          <div className="linha">
            <button className="secundario" onClick={() => csvRef.current?.click()}>{c.total ? "Substituir situações" : "Carregar situações"}</button>
            <a className="botao-link" href="/modelo-situacoes.csv" download>Baixar modelo de arquivo</a>
          </div>
          {d.situacoes.length > 0 && (
            <table className="tabela">
              <thead><tr><th>Código</th><th>Título</th><th>Origem</th><th>Prioridade</th><th>Status</th><th></th></tr></thead>
              <tbody>
                {d.situacoes.map((s) => (
                  <tr key={s.id}>
                    <td>{s.codigo}</td>
                    <td><details><summary>{s.titulo}</summary><p style={{ marginTop: 6 }}>{s.descricao}</p>{s.base_contexto && <p className="suave"><b>Base de contexto (só a IA lê):</b> {s.base_contexto}</p>}</details></td>
                    <td>{s.origem || ""}</td>
                    <td><input style={{ width: 70, padding: 6 }} type="number" defaultValue={s.prioridade} onBlur={(x) => { if (Number(x.target.value) !== s.prioridade) acao({ acao: "situacao", situacao_id: s.id, prioridade: x.target.value }); }} /></td>
                    <td>{STATUS_SIT[s.status]}</td>
                    <td>{s.status !== "disponivel" && <button className="mini secundario" onClick={() => acao({ acao: "situacao", situacao_id: s.id, status: "disponivel" })}>Devolver à fila</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="cartao">
          <p><b>Rodadas</b></p>
          <div className="grade3">
            <label>Grupos previstos por rodada<input type="number" min={1} value={form.grupos_previstos} onChange={(x) => setForm({ ...form, grupos_previstos: x.target.value })} /></label>
            <label>Reserva para trocas<input type="number" min={0} value={form.reserva} onChange={(x) => setForm({ ...form, reserva: x.target.value })} /></label>
            <label>Rodadas planejadas<input type="number" min={1} value={form.rodadas_planejadas} onChange={(x) => mudarPlanejadas(x.target.value)} /></label>
          </div>
          <p style={{ marginTop: 10 }}>As situações permitem <b>{possiveisForm}</b> rodada{possiveisForm === 1 ? "" : "s"} ({c.total} situações, menos {form.reserva || 0} de reserva, divididas por {form.grupos_previstos || 1} grupos).</p>
          {Number(form.rodadas_planejadas) > possiveisForm && <p className="erro">As rodadas planejadas passam das possíveis. Faltariam situações.</p>}
          <table className="tabela" style={{ maxWidth: 520 }}>
            <thead><tr><th>Rodada</th><th>Tempo (min)</th><th></th></tr></thead>
            <tbody>
              {tempos.map((t, i) => (
                <tr key={t.numero}>
                  <td>{t.numero}</td>
                  <td>{t.status === "nao_iniciada" ? <input style={{ width: 80, padding: 6 }} type="number" min={1} value={t.duracao_min} onChange={(x) => mudarTempo(i, x.target.value)} /> : <span>{t.duracao_min} <span className="suave">({t.status === "aberta" ? "em andamento" : "encerrada"})</span></span>}</td>
                  <td>{t.status === "nao_iniciada" && i < tempos.length - 1 && <button className="mini secundario" onClick={() => aplicarSeguintes(i)}>Aplicar às seguintes</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="suave">Mudanças valem só para rodadas não iniciadas. Para a rodada em andamento, use +1 e −1 min no Painel do dia.</p>
        </div>
        <div className="linha"><button onClick={() => acao({ acao: "config", ...form, tempos }, true)}>Salvar</button></div>

        <div className="cartao" style={{ marginTop: 28 }}>
          <p><b>Apagar encontro</b></p>
          <p className="suave">Apaga o encontro e tudo o que os grupos escreveram. Digite o nome do encontro para confirmar.</p>
          <input value={apagar} onChange={(x) => setApagar(x.target.value)} placeholder={e.nome} />
          <div className="linha"><button className="secundario perigo" disabled={apagar.trim().toLowerCase() !== e.nome.trim().toLowerCase()} onClick={() => acao({ acao: "apagar", confirmacao: apagar })}>Apagar</button></div>
        </div>
      </>)}

      {aba === "painel" && (<>
        <div className="painel-dia">
          <div className="cartao qr-bloco">
            {qr && <img src={qr} alt="QR Code do encontro" style={{ width: "100%", maxWidth: 260 }} />}
            <p className="suave" style={{ wordBreak: "break-all", fontSize: 13 }}>{link}</p>
            <div className="linha">
              <button className="secundario mini" onClick={() => navigator.clipboard?.writeText(link).then(() => setAviso("Link copiado."))}>Copiar link</button>
              <button className="secundario mini" onClick={() => setCheia(true)}>Tela cheia</button>
            </div>
          </div>
          <div className="cartao">
            {d.aberta ? (<>
              <p className="painel-titulo">Rodada {d.aberta.numero} em andamento</p>
              <p className={`relogio-grande ${restante <= 120000 ? "fim" : ""}`}>{restante > 0 ? relogio(restante) : "0:00"}</p>
              {restante <= 0 && <p className="suave">Tempo esgotado. Os grupos têm 30 segundos para pedir mais 1 minuto; depois o app grava e encerra.</p>}
              <div className="linha">
                <button className="secundario" onClick={() => acao({ acao: "ajustar", minutos: 1 })}>+1 min</button>
                <button className="secundario" onClick={() => acao({ acao: "ajustar", minutos: -1 })}>−1 min</button>
                <button className="secundario perigo" onClick={() => { if (window.confirm("Encerrar a rodada agora? O app grava até onde cada grupo chegou.")) acao({ acao: "encerrar_rodada" }); }}>Encerrar agora</button>
              </div>
            </>) : (<>
              <p className="painel-titulo">Nenhuma rodada aberta</p>
              {e.status === "encerrado" ? <p>Encontro encerrado.</p> : d.proxima ? (
                <div className="linha"><button onClick={() => acao({ acao: "abrir" })}>Abrir rodada {d.proxima} ({d.rodadas.find((r) => r.numero === d.proxima)?.duracao_min} min)</button></div>
              ) : <p className="suave">Todas as rodadas planejadas já foram feitas. Aumente as rodadas planejadas na Preparação para abrir outra.</p>}
            </>)}
            <p style={{ marginTop: 14 }}>{c.disponiveis} situações disponíveis · ainda dá para {c.possiveis_agora} rodada{c.possiveis_agora === 1 ? "" : "s"} · {c.itens} itens escritos</p>
            {c.disponiveis === 0 && c.total > 0 && <p className="erro">Não há mais situações disponíveis.</p>}
          </div>
        </div>

        {d.aberta && (<>
          <p className="painel-titulo" style={{ marginTop: 18 }}>Sessões da rodada {d.aberta.numero} ({d.cartoes.length})</p>
          {!d.cartoes.length && <p className="suave">Nenhum grupo entrou ainda.</p>}
          <div className="cartoes-sessao">
            {d.cartoes.map((s, i) => (
              <div key={i} className={`cartao sessao-${s.status.replace(/ /g, "-")}`}>
                <p style={{ margin: 0 }}><b>{s.codigo ? `Rodada ${d.aberta.numero} · ${s.codigo}` : "Aguardando situação"}</b></p>
                {s.titulo && <p className="suave" style={{ margin: "4px 0" }}>{s.titulo}</p>}
                <p style={{ margin: "6px 0 0", fontSize: 15 }}>{s.status}{s.etapa ? ` · etapa ${ETAPAS[s.etapa]}` : ""}</p>
                <p className="suave" style={{ margin: "4px 0 0" }}>{s.itens} ite{s.itens === 1 ? "m" : "ns"}{s.extensao ? " · pediu +1 min" : ""}{s.trocas ? ` · trocou ${s.trocas}x` : ""}</p>
              </div>
            ))}
          </div>
        </>)}
        {Object.keys(d.resumo_rodadas).length > 0 && (
          <p className="suave" style={{ marginTop: 14 }}>
            {Object.entries(d.resumo_rodadas).map(([n, r]) => `Rodada ${n}: ${r.enviados} enviados, ${r.tempo} não enviados`).join(" · ")}
          </p>
        )}
        <div className="linha" style={{ marginTop: 20 }}>
          <a href={`/api/admin/encontros/exportar?id=${id}`}><button>Exportar para Excel</button></a>
          {e.status !== "encerrado"
            ? <button className="secundario" onClick={() => { if (window.confirm("Encerrar o encontro? O link deixa de aceitar entradas.")) acao({ acao: "encerrar_encontro" }); }}>Encerrar encontro</button>
            : <button className="secundario" onClick={() => acao({ acao: "reabrir_encontro" })}>Reabrir encontro</button>}
        </div>
      </>)}

      {aba === "aprofundamento" && (<>
        <p className="suave">Situações trocadas pelos grupos depois da pergunta de entendimento. Elas não voltam à fila sozinhas.</p>
        {!d.aprofundamento.length && <p className="suave">Nenhuma situação trocada.</p>}
        {d.aprofundamento.map((a, i) => (
          <div key={i} className="cartao">
            <p style={{ margin: 0 }}><b>{a.codigo} · {a.titulo}</b> <span className="suave">· rodada {a.rodada}</span></p>
            <p style={{ marginTop: 8 }}><b>Pergunta do grupo:</b> {a.pergunta}</p>
            <p><b>Resposta da IA:</b> {a.resposta}</p>
            {a.status_atual === "aprofundamento" && <button className="mini secundario" onClick={() => acao({ acao: "situacao", situacao_id: a.situacao_id, status: "disponivel" })}>Devolver à fila</button>}
          </div>
        ))}
      </>)}

      {aba === "ia" && (<>
        <p className="suave">Cada vez que a IA respondeu a um grupo, do mais recente para o mais antigo.</p>
        {!registros && <p className="suave">Carregando…</p>}
        {registros && !registros.length && <p className="suave">Nenhum registro ainda.</p>}
        {(registros || []).map((r, i) => {
          const sit = d.situacoes.find((s) => s.id === r.situacao_id);
          return (
            <div key={i} className="cartao">
              <p className="suave" style={{ margin: 0 }}>{new Date(r.criado_em).toLocaleTimeString("pt-BR")} · rodada {r.rodada_numero} · {sit?.codigo || ""} · {r.funcao === "entendimento" ? "pergunta de entendimento" : "devolução da forma"}</p>
              <p style={{ marginTop: 8 }}><b>Grupo:</b> {r.entrada?.pergunta || r.entrada?.texto}</p>
              <p style={{ margin: 0 }}><b>IA:</b> {r.saida?.erro ? "(falhou)" : r.saida?.texto || `${r.saida?.devolucao || ""} ${r.saida?.pergunta || ""} (${r.saida?.classificacao || ""})`}</p>
            </div>
          );
        })}
      </>)}

      {cheia && (
        <div className="tela-cheia" onClick={() => setCheia(false)}>
          <p className="tela-cheia-titulo">{d.aberta ? `Rodada ${d.aberta.numero}` : e.nome}</p>
          {qr && <img src={qr} alt="QR Code" />}
          {d.aberta && <p className={`relogio-grande ${restante <= 120000 ? "fim" : ""}`}>{restante > 0 ? relogio(restante) : "0:00"}</p>}
          <p className="suave">Toque para fechar</p>
        </div>
      )}
    </div>
  );
}
