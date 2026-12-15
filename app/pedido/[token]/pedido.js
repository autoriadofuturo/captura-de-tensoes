"use client";
import { useEffect, useState } from "react";

async function chamar(corpo) {
  const r = await fetch("/api/pedido", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.erro || "Algo deu errado.");
  return d;
}

const data = (d) => d.split("-").reverse().join("/");

export default function Pedido({ token }) {
  const [d, setD] = useState(null);
  const [grupos, setGrupos] = useState([]);
  const [obs, setObs] = useState("");
  const [erro, setErro] = useState("");
  const [ok, setOk] = useState(false);
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    chamar({ token, acao: "ver" }).then((x) => { setD(x); setGrupos(x.grupos.length ? x.grupos : [{ rotulo: "", pessoas: "" }]); }).catch((e) => setErro(e.message));
  }, [token]);

  if (!d) return <main><p className={erro ? "erro" : "suave"}>{erro || "Carregando…"}</p></main>;
  const total = grupos.reduce((t, g) => t + (Number(g.pessoas) || 0), 0);
  const muda = (i, k, v) => setGrupos(grupos.map((g, j) => (j === i ? { ...g, [k]: v } : g)));

  if (ok) return (
    <main>
      <h1>Confirmação recebida</h1>
      <div className="cartao"><p>Obrigado pela confirmação. Antes de a escuta ser enviada ao grupo, vou revisar as informações e retorno com o link oficial.</p><p className="suave">Tércio Barelli · Autoria do Futuro</p></div>
    </main>
  );

  return (
    <main>
      <p className="suave">Confirmação da escuta</p>
      <h1>{d.organizacao}</h1>
      <div className="cartao">
        {d.contratante && <p>Olá, {d.contratante.split(" ")[0]}.</p>}
        <p>Preparei a escuta prévia {d.encontro_nome ? <>ao encontro <b>{d.encontro_nome}</b>{d.encontro_data ? <>, em <b>{data(d.encontro_data)}</b></> : ""}</> : d.encontro_data ? <>ao nosso encontro de <b>{data(d.encontro_data)}</b></> : "ao nosso encontro"}. Cada pessoa responde, pelo celular, a uma conversa curta sobre o trabalho. As respostas são anônimas: a organização recebe apenas temas e padrões, nunca respostas individuais.</p>
        <p>Peço que confira o resumo abaixo e informe o número de pessoas de cada grupo. Se algo precisar de ajuste, é possível alterar nesta mesma página.</p>
        <p className="suave">Tércio Barelli · Autoria do Futuro</p>
      </div>

      <div className="cartao">
        <p><b>Resumo</b></p>
        <p>{d.uso}</p>
        <p>Prazo para responder: <b>{data(d.prazo)}</b></p>
        <p>Como as pessoas entram: {d.acesso === "direto" ? "direto pelo link, sem cadastro" : `com um código enviado ao e-mail de trabalho (${d.dominios.map((x) => "@" + x).join(", ")})`}</p>
        <p>Para conhecer a conversa, <a href={`/r/${d.link}`} target="_blank" rel="noopener">acesse a versão de teste</a>. As respostas dadas no teste são apagadas antes de a escuta começar.</p>
      </div>

      <div className="cartao">
        <p><b>Quem responde à escuta</b></p>
        {d.recado && d.recado.split("\n").filter(Boolean).map((t, i) => <p key={i}>{t}</p>)}
        <p className="suave">Os grupos abaixo são as pessoas que vão responder à escuta. O número de cada grupo serve para acompanharmos a participação e proteger o anonimato.</p>
        <p style={{ marginTop: 14 }}><b>Quantas pessoas em cada grupo?</b></p>
        <p className="suave">Cada grupo precisa de pelo menos 5 pessoas. Com menos, daria para reconhecer quem respondeu. Se um grupo tiver menos de 5, junte com outro e ajuste o nome.</p>
        {grupos.map((g, i) => (
          <div key={i} className="grupo-linha">
            <input value={g.rotulo} placeholder="Nome do grupo" disabled={!d.editavel} onChange={(e) => muda(i, "rotulo", e.target.value)} />
            <input inputMode="numeric" value={g.pessoas} placeholder="Pessoas" disabled={!d.editavel} onChange={(e) => muda(i, "pessoas", e.target.value.replace(/\D/g, ""))} />
            {d.editavel && grupos.length > 1 && <button className="secundario" onClick={() => setGrupos(grupos.filter((_, j) => j !== i))}>Tirar</button>}
          </div>
        ))}
        {d.editavel && <div className="linha"><button className="secundario" onClick={() => setGrupos([...grupos, { rotulo: "", pessoas: "" }])}>Acrescentar grupo</button></div>}
        <p style={{ marginTop: 10 }}>Total: <b>{total}</b> pessoas</p>
      </div>

      {d.editavel ? (
        <div className="cartao">
          <p><b>Observações (opcional)</b></p>
          <textarea value={obs} onChange={(e) => setObs(e.target.value)} />
          <div className="linha">
            <button disabled={ocupado} onClick={async () => {
              setErro(""); setOcupado(true);
              try { await chamar({ token, acao: "confirmar", grupos, observacao: obs }); setOk(true); } catch (e) { setErro(e.message); } finally { setOcupado(false); }
            }}>{d.confirmado ? "Confirmar de novo" : "Confirmar"}</button>
          </div>
          {erro && <p className="erro">{erro}</p>}
        </div>
      ) : <div className="cartao"><p>Esta escuta já foi validada. Para mudar algo, fale com quem enviou o link.</p></div>}
    </main>
  );
}
