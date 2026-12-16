"use client";
import { useEffect, useState } from "react";
import Entrada from "../entrada";

async function chamar(corpo) {
  const r = await fetch("/api/admin/encontros", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.erro || "Algo deu errado.");
  return d;
}

const ESTADOS = { rascunho: "Em teste", pronto: "Pronto", em_andamento: "Em andamento", encerrado: "Encerrado" };
const dataBr = (d) => (d ? d.split("-").reverse().join("/") : "sem data");

function Encontros() {
  const [lista, setLista] = useState(null);
  const [novo, setNovo] = useState({ cliente: "", nome: "", data: "" });
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => { chamar({ acao: "listar" }).then((d) => setLista(d.encontros)).catch((e) => setErro(e.message)); }, []);

  async function criar() {
    setErro(""); setOcupado(true);
    try {
      const d = await chamar({ acao: "criar", ...novo });
      window.location.href = `/admin/encontros/${d.id}`;
    } catch (e) { setErro(e.message); setOcupado(false); }
  }

  const porEmpresa = {};
  for (const e of lista || []) (porEmpresa[e.cliente] ||= []).push(e);

  return (
    <main>
      <h1>Encontros com dinâmica em sala</h1>
      <p className="suave">Cada encontro fica no espaço da empresa. Os grupos trabalham as situações no celular, por rodadas.</p>
      {!lista && !erro && <p className="suave">Carregando…</p>}
      {lista && !lista.length && <p className="suave">Nenhum encontro ainda.</p>}
      {Object.entries(porEmpresa).map(([empresa, itens]) => (
        <div key={empresa}>
          <p className="painel-titulo" style={{ marginTop: 22 }}>{empresa}</p>
          {itens.map((e) => (
            <a key={e.id} href={`/admin/encontros/${e.id}`} className="cartao" style={{ display: "block", textDecoration: "none", color: "inherit" }}>
              <p style={{ margin: 0 }}><b>{e.nome}</b></p>
              <p className="suave" style={{ margin: "4px 0 0" }}>{dataBr(e.data)} · {ESTADOS[e.status] || e.status} · {e.situacoes} situações</p>
            </a>
          ))}
        </div>
      ))}

      <div className="cartao" style={{ marginTop: 28 }}>
        <p><b>Novo encontro</b></p>
        <p className="suave">Empresa</p>
        <input value={novo.cliente} placeholder="Vision One" onChange={(e) => setNovo({ ...novo, cliente: e.target.value })} />
        <p className="suave" style={{ marginTop: 10 }}>Nome oficial do encontro</p>
        <input value={novo.nome} placeholder="Encontro do time executivo" onChange={(e) => setNovo({ ...novo, nome: e.target.value })} />
        <p className="suave" style={{ marginTop: 10 }}>Data</p>
        <input type="date" value={novo.data} onChange={(e) => setNovo({ ...novo, data: e.target.value })} />
        <div className="linha"><button disabled={ocupado || !novo.cliente.trim() || !novo.nome.trim()} onClick={criar}>Criar encontro</button></div>
      </div>
      {erro && <p className="erro">{erro}</p>}
    </main>
  );
}

export default function Pagina() {
  return <Entrada><Encontros /></Entrada>;
}
