"use client";
import { useEffect, useState } from "react";
import Entrada from "../entrada";

async function chamar(corpo) {
  const r = await fetch("/api/admin/escutas", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.erro || "Algo deu errado.");
  return d;
}


// Painel de participação: só totais, nunca quem respondeu.
function Painel({ e }) {
  const total = Math.max(e.pessoas || 0, e.iniciadas);
  const conc = e.concluidas;
  const andamento = Math.max(0, e.iniciadas - conc);
  const faltam = Math.max(0, total - e.iniciadas);
  const pc = (n) => (total ? (n / total) * 100 : 0);
  return (
    <div className="painel">
      <p className="painel-titulo">Participação</p>
      <p className="painel-numero"><b>{Math.round(pc(conc))}%</b> concluíram · {conc} de {total} pessoas</p>
      <div className="progresso">
        <div className="b-conc" style={{ width: pc(conc) + "%" }} />
        <div className="b-and" style={{ width: pc(andamento) + "%" }} />
      </div>
      <div className="legenda">
        <span><i className="b-conc" />{conc} concluíram</span>
        <span><i className="b-and" />{andamento} em andamento</span>
        <span><i className="b-falta" />{faltam} ainda não começaram</span>
      </div>
    </div>
  );
}

function Escutas() {
  const senha = undefined;
  const [dentro, setDentro] = useState(false);
  const [escutas, setEscutas] = useState([]);
  const [modelos, setModelos] = useState([]);
  const [editando, setEditando] = useState(null);
  const [validando, setValidando] = useState(null);
  const [apagando, setApagando] = useState(null);
  const [confirmacao, setConfirmacao] = useState("");
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const base = typeof window !== "undefined" ? window.location.origin : "";

  async function acao(fn) {
    setErro(""); setOcupado(true);
    try { await fn(); } catch (e) { setErro(e.message); } finally { setOcupado(false); }
  }

  useEffect(() => { acao(async () => { const d = await chamar({ acao: "listar" }); setEscutas(d.escutas); setModelos(d.modelos); setDentro(true); }); }, []);
  if (!dentro) return <main><p className="suave">{erro || "Carregando…"}</p></main>;

  return (
    <main>
      <h1>Escutas</h1>
      <div className="linha" style={{ marginTop: 0 }}><button className="secundario" disabled={ocupado} onClick={() => acao(async () => setEscutas((await chamar({ acao: "listar" })).escutas))}>Atualizar números</button></div>
      {escutas.map((e) => (
        <div className="cartao" key={e.link}>
          <p><b>{e.nome}</b> · {e.modelo_nome}</p>
          <p className="suave">Prazo {e.prazo.split("-").reverse().join("/")} · {e.estado === "rascunho" ? "em teste" : e.estado === "aberta" ? "aberta para respostas" : "fechada para respostas"} · {e.acesso === "direto" ? "entrada direta pelo link" : "entrada com código"}</p>
          {e.pedido_pendente ? <p className="aviso-pedido">Aguardando a contratante informar o número de pessoas por grupo.</p> : <Painel e={e} />}
          {e.pedido && <p className="suave" style={{ wordBreak: "break-all" }}>Link da contratante: {base}/pedido/{e.pedido}</p>}
          <p style={{ wordBreak: "break-all" }}>{base}/r/{e.link}</p>
          <div className="linha">
            <button className="secundario" onClick={() => navigator.clipboard?.writeText(`${base}/r/${e.link}`)}>Copiar link</button>
            {e.pedido && <button className="secundario" onClick={() => navigator.clipboard?.writeText(`${base}/pedido/${e.pedido}`)}>Copiar link da contratante</button>}
            {e.estado === "rascunho" && <a href={`/admin/simular?link=${e.link}`}><button className="secundario">Simular</button></a>}
            {e.estado === "rascunho" && <button disabled={ocupado} onClick={() => setValidando(e.link)}>Validar e tornar oficial</button>}
            {e.estado === "fechada" && e.iniciadas === 0 && <button className="secundario" disabled={ocupado} onClick={() => acao(async () => setEscutas((await chamar({ acao: "estado", link: e.link, estado: "rascunho" })).escutas))}>Colocar em teste</button>}
            {e.estado === "rascunho" ? null : e.estado === "aberta"
              ? <button className="secundario" disabled={ocupado} onClick={() => acao(async () => setEscutas((await chamar({ senha, acao: "estado", link: e.link, estado: "fechada" })).escutas))}>Fechar</button>
              : <button className="secundario" disabled={ocupado} onClick={() => acao(async () => setEscutas((await chamar({ senha, acao: "estado", link: e.link, estado: "aberta" })).escutas))}>Abrir</button>}
            <a href={`/admin/consolidado?link=${e.link}`}><button className="secundario">Consolidado</button></a>
            <button className="secundario perigo" onClick={() => { setApagando(e.link); setConfirmacao(""); }}>Apagar</button>
            <button className="secundario" onClick={() => setEditando({ link: e.link, prazo: e.prazo, uso: e.uso || modelos.find((m) => m.chave === e.modelo)?.uso || "", acesso: e.acesso || "codigo", recado_contratante: e.recado_contratante || "", encontro_nome: e.encontro_nome || "", encontro_data: e.encontro_data || "", contratante_nome: e.contratante_nome || "", contratante_email: e.contratante_email || "", contexto: e.contexto || "", relatorio_abertura: e.relatorio_abertura || "", relatorio_fechamento: e.relatorio_fechamento || "" })}>Editar</button>
          </div>
          {apagando === e.link && (
            <div className="aviso-validar">
              <p><b>Apagar esta escuta para sempre?</b></p>
              <p>Saem do banco de dados todas as respostas, a configuração, os grupos e o link. Não há como desfazer. {e.estado !== "rascunho" && "Se ainda vai usar o consolidado ou a apresentação, baixe os dois antes."}</p>
              <p>Para confirmar, digite o nome da escuta: <b>{e.nome}</b></p>
              <input value={confirmacao} onChange={(x) => setConfirmacao(x.target.value)} />
              <div className="linha">
                <button disabled={ocupado || confirmacao.trim().toLowerCase() !== e.nome.trim().toLowerCase()} onClick={() => acao(async () => { setEscutas((await chamar({ acao: "apagar", link: e.link, confirmacao })).escutas); setApagando(null); })}>Apagar para sempre</button>
                <button className="secundario" onClick={() => setApagando(null)}>Cancelar</button>
              </div>
            </div>
          )}
          {validando === e.link && (
            <div className="aviso-validar">
              <p><b>Validar o teste e tornar esta escuta oficial?</b></p>
              <p>As {e.iniciadas} conversa(s) feitas no teste serão apagadas para sempre. O link continua o mesmo. A escuta fica fechada, e você clica em "Abrir" quando for enviar ao grupo.</p>
              <div className="linha">
                <button disabled={ocupado} onClick={() => acao(async () => { setEscutas((await chamar({ acao: "validar", link: e.link })).escutas); setValidando(null); })}>Sim, apagar o teste e validar</button>
                <button className="secundario" onClick={() => setValidando(null)}>Cancelar</button>
              </div>
            </div>
          )}
          {editando?.link === e.link && (
            <div style={{ marginTop: 12 }}>
              <p><b>Para que as respostas serão usadas</b></p>
              <p className="suave">Aparece para quem responde, no fim da conversa.</p>
              <textarea value={editando.uso} onChange={(x) => setEditando({ ...editando, uso: x.target.value })} />
              {modelos.find((m) => m.chave === e.modelo)?.contexto && (<>
                <p style={{ marginTop: 12 }}><b>{modelos.find((m) => m.chave === e.modelo).contexto.rotulo}</b></p>
                <textarea value={editando.contexto} onChange={(x) => setEditando({ ...editando, contexto: x.target.value })} />
              </>)}
              <p style={{ marginTop: 12 }}><b>O relatório deve abrir mostrando</b></p>
              <p className="suave">O que você precisa enxergar primeiro, pensando no próximo encontro.</p>
              <textarea value={editando.relatorio_abertura} onChange={(x) => setEditando({ ...editando, relatorio_abertura: x.target.value })} />
              <p style={{ marginTop: 12 }}><b>O relatório deve fechar mostrando</b></p>
              <textarea value={editando.relatorio_fechamento} onChange={(x) => setEditando({ ...editando, relatorio_fechamento: x.target.value })} />
              <p style={{ marginTop: 12 }}><b>Encontro que a escuta prepara</b></p>
              <input placeholder="Nome oficial do encontro" value={editando.encontro_nome} onChange={(x) => setEditando({ ...editando, encontro_nome: x.target.value })} />
              <div style={{ height: 8 }} />
              <input type="date" value={editando.encontro_data} onChange={(x) => setEditando({ ...editando, encontro_data: x.target.value })} />
              <p style={{ marginTop: 12 }}><b>Contratante</b></p>
              <p className="suave">O primeiro nome aparece na saudação da página de confirmação.</p>
              <input placeholder="Nome" value={editando.contratante_nome} onChange={(x) => setEditando({ ...editando, contratante_nome: x.target.value })} />
              <div style={{ height: 8 }} />
              <input placeholder="E-mail" value={editando.contratante_email} onChange={(x) => setEditando({ ...editando, contratante_email: x.target.value })} />
              {e.estado === "rascunho" && (<>
                <p style={{ marginTop: 12 }}><b>Recado para a contratante</b></p>
                <p className="suave">Aparece na página de confirmação, acima dos grupos.</p>
                <textarea value={editando.recado_contratante} onChange={(x) => setEditando({ ...editando, recado_contratante: x.target.value })} />
              </>)}
              <p style={{ marginTop: 12 }}><b>Como as pessoas entram</b></p>
              <p className="suave">Com código: a pessoa informa o e-mail de trabalho e recebe um código. Garante uma resposta por pessoa, com mais passos. Direto: o link abre a conversa. Mais simples, mas quem tiver o link pode responder. Bom para grupos pequenos, com pouco tempo e link enviado só ao grupo.</p>
              <select value={editando.acesso} onChange={(x) => setEditando({ ...editando, acesso: x.target.value })}><option value="codigo">Com código por e-mail</option><option value="direto">Direto pelo link</option></select>
              <p style={{ marginTop: 12 }}><b>Prazo</b></p>
              <input type="date" value={editando.prazo} onChange={(x) => setEditando({ ...editando, prazo: x.target.value })} />
              <div className="linha">
                <button disabled={ocupado} onClick={() => acao(async () => { setEscutas((await chamar({ senha, acao: "editar", ...editando })).escutas); setEditando(null); })}>Salvar</button>
                <button className="secundario" onClick={() => setEditando(null)}>Cancelar</button>
              </div>
              {erro && <p className="erro">{erro}</p>}
            </div>
          )}
        </div>
      ))}

      {erro && <p className="erro">{erro}</p>}
    </main>
  );
}

export default function Pagina() {
  return <Entrada><Escutas /></Entrada>;
}
