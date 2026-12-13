"use client";
import { useEffect, useState } from "react";
import Entrada from "../entrada";

async function chamar(corpo) {
  const r = await fetch("/api/admin/escutas", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.erro || "Algo deu errado.");
  return d;
}

const VAZIO = { nome: "", modelo: "escuta_previa", uso: "", relatorio_abertura: "", relatorio_fechamento: "", prazo: "", dominios: "", total: "", grupos: "", contexto: "", contratante_nome: "", contratante_email: "" };

// Painel de participação: só totais, nunca quem respondeu.
function Painel({ e }) {
  const total = e.pessoas || 0;
  const andamento = Math.max(0, e.iniciadas - e.concluidas);
  const pct = total ? Math.min(100, Math.round((e.concluidas / total) * 100)) : 0;
  const faltam = Math.max(0, total - e.iniciadas);
  return (
    <div className="painel">
      <p className="painel-titulo">Participação</p>
      <p className="painel-numero"><b>{e.concluidas}</b> de {total || "?"} concluíram</p>
      <div className="barra"><div style={{ width: pct + "%" }} /></div>
      <p className="suave">{andamento} em andamento · {faltam} ainda não começaram</p>
    </div>
  );
}

function Escutas() {
  const senha = undefined;
  const [dentro, setDentro] = useState(false);
  const [escutas, setEscutas] = useState([]);
  const [modelos, setModelos] = useState([]);
  const [f, setF] = useState(VAZIO);
  const [criada, setCriada] = useState("");
  const [editando, setEditando] = useState(null);
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const base = typeof window !== "undefined" ? window.location.origin : "";

  async function acao(fn) {
    setErro(""); setOcupado(true);
    try { await fn(); } catch (e) { setErro(e.message); } finally { setOcupado(false); }
  }
  const campo = (k) => ({ value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }) });

  useEffect(() => { acao(async () => { const d = await chamar({ acao: "listar" }); setEscutas(d.escutas); setModelos(d.modelos); setDentro(true); }); }, []);
  if (!dentro) return <main><p className="suave">{erro || "Carregando…"}</p></main>;

  return (
    <main>
      <h1>Escutas</h1>
      <div className="linha" style={{ marginTop: 0 }}><button className="secundario" disabled={ocupado} onClick={() => acao(async () => setEscutas((await chamar({ acao: "listar" })).escutas))}>Atualizar números</button></div>
      {escutas.map((e) => (
        <div className="cartao" key={e.link}>
          <p><b>{e.nome}</b> · {e.modelo_nome}</p>
          <p className="suave">Prazo {e.prazo.split("-").reverse().join("/")} · {e.estado === "aberta" ? "aberta para respostas" : "fechada para respostas"}</p>
          <Painel e={e} />
          <p style={{ wordBreak: "break-all" }}>{base}/r/{e.link}</p>
          <div className="linha">
            <button className="secundario" onClick={() => navigator.clipboard?.writeText(`${base}/r/${e.link}`)}>Copiar link</button>
            {e.estado === "aberta"
              ? <button className="secundario" disabled={ocupado} onClick={() => acao(async () => setEscutas((await chamar({ senha, acao: "estado", link: e.link, estado: "fechada" })).escutas))}>Fechar</button>
              : <button className="secundario" disabled={ocupado} onClick={() => acao(async () => setEscutas((await chamar({ senha, acao: "estado", link: e.link, estado: "aberta" })).escutas))}>Abrir</button>}
            <a href={`/admin/consolidado?link=${e.link}`}><button className="secundario">Consolidado</button></a>
            <button className="secundario" onClick={() => setEditando({ link: e.link, prazo: e.prazo, uso: e.uso || modelos.find((m) => m.chave === e.modelo)?.uso || "", contexto: e.contexto || "", relatorio_abertura: e.relatorio_abertura || "", relatorio_fechamento: e.relatorio_fechamento || "" })}>Editar</button>
          </div>
          {editando?.link === e.link && (
            <div style={{ marginTop: 12 }}>
              <p><b>Para que as respostas serão usadas</b></p>
              <p className="suave">Aparece para quem responde, no fim da conversa.</p>
              <textarea value={editando.uso} onChange={(x) => setEditando({ ...editando, uso: x.target.value })} />
              {e.modelo === "debriefing" && (<>
                <p style={{ marginTop: 12 }}><b>O que foi vivido</b></p>
                <textarea value={editando.contexto} onChange={(x) => setEditando({ ...editando, contexto: x.target.value })} />
              </>)}
              <p style={{ marginTop: 12 }}><b>O relatório deve abrir mostrando</b></p>
              <p className="suave">O que você precisa enxergar primeiro, pensando no próximo encontro.</p>
              <textarea value={editando.relatorio_abertura} onChange={(x) => setEditando({ ...editando, relatorio_abertura: x.target.value })} />
              <p style={{ marginTop: 12 }}><b>O relatório deve fechar mostrando</b></p>
              <textarea value={editando.relatorio_fechamento} onChange={(x) => setEditando({ ...editando, relatorio_fechamento: x.target.value })} />
              <p style={{ marginTop: 12 }}><b>Prazo</b></p>
              <input type="date" value={editando.prazo} onChange={(x) => setEditando({ ...editando, prazo: x.target.value })} />
              <div className="linha">
                <button disabled={ocupado} onClick={() => acao(async () => { setEscutas((await chamar({ senha, acao: "editar", ...editando })).escutas); setEditando(null); })}>Salvar</button>
                <button className="secundario" onClick={() => setEditando(null)}>Cancelar</button>
              </div>
            </div>
          )}
        </div>
      ))}

      <h1 style={{ marginTop: 28 }}>Nova escuta</h1>
      <div className="cartao">
        <p><b>Organização</b></p>
        <input placeholder="Nome que as pessoas vão ver" {...campo("nome")} />
        <p style={{ marginTop: 12 }}><b>Modelo</b></p>
        <select {...campo("modelo")}>{modelos.map((m) => <option key={m.chave} value={m.chave}>{m.nome}</option>)}</select>
        {f.modelo === "debriefing" && (<>
          <p style={{ marginTop: 12 }}><b>O que foi vivido</b></p>
          <p className="suave">Um parágrafo, sem nomes. A IA usa só para perguntar sobre momentos concretos.</p>
          <textarea {...campo("contexto")} />
        </>)}
        <p style={{ marginTop: 12 }}><b>Para que as respostas serão usadas</b></p>
        <p className="suave">Aparece para quem responde, no fim da conversa. Seja específico. Ex.: "As respostas, reunidas em temas, serão usadas para preparar o encontro de iniciativas estratégicas."</p>
        <textarea placeholder={modelos.find((m) => m.chave === f.modelo)?.uso || ""} {...campo("uso")} />
        <p style={{ marginTop: 12 }}><b>O relatório deve abrir mostrando</b></p>
        <p className="suave">O que você precisa enxergar primeiro, pensando no próximo encontro. Ex.: onde o grupo está em relação às iniciativas estratégicas.</p>
        <textarea {...campo("relatorio_abertura")} />
        <p style={{ marginTop: 12 }}><b>O relatório deve fechar mostrando</b></p>
        <p className="suave">Ex.: o que travou a conversa, onde o grupo gastou tempo, onde estão as tensões.</p>
        <textarea {...campo("relatorio_fechamento")} />
        <p style={{ marginTop: 12 }}><b>Prazo para responder</b></p>
        <input type="date" {...campo("prazo")} />
        <p style={{ marginTop: 12 }}><b>Domínio dos e-mails</b></p>
        <p className="suave">A parte depois do @. Mais de um? Separe por vírgula. Só quem tem e-mail desses domínios entra.</p>
        <input placeholder="empresa.com.br" {...campo("dominios")} />
        <p style={{ marginTop: 12 }}><b>Grupos</b></p>
        <p className="suave">Deixe vazio para um grupo só e informe o total de pessoas. Para separar, escreva um grupo por linha: nome; número de pessoas. Cada grupo precisa de 5 pessoas ou mais.</p>
        <input type="number" placeholder="Total de pessoas" {...campo("total")} />
        <div style={{ height: 8 }} />
        <textarea placeholder={"Liderança; 6\nTime; 12"} {...campo("grupos")} />
        <p style={{ marginTop: 12 }}><b>Contratante (opcional)</b></p>
        <input placeholder="Nome" {...campo("contratante_nome")} />
        <div style={{ height: 8 }} />
        <input placeholder="E-mail" {...campo("contratante_email")} />
        <div className="linha"><button disabled={ocupado} onClick={() => acao(async () => {
          const d = await chamar({ senha, acao: "criar", ...f }); setEscutas(d.escutas); setCriada(d.link); setF(VAZIO);
        })}>Criar escuta</button></div>
        {criada && <p style={{ marginTop: 10 }}>Escuta criada. Link para enviar às pessoas: <b style={{ wordBreak: "break-all" }}>{base}/r/{criada}</b></p>}
        {erro && <p className="erro">{erro}</p>}
      </div>
    </main>
  );
}

export default function Pagina() {
  return <Entrada><Escutas /></Entrada>;
}
