"use client";
import { useEffect, useState } from "react";
import Entrada from "../entrada";

async function chamar(corpo) {
  const r = await fetch("/api/consolidar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.erro || "Algo deu errado.");
  return d;
}

function Consolidado() {
  const senha = undefined;
  const [link, setLink] = useState("");
  const [resumo, setResumo] = useState(null);
  const [texto, setTexto] = useState("");
  const [andamento, setAndamento] = useState("");
  const [erro, setErro] = useState("");
  useEffect(() => { const l = new URLSearchParams(window.location.search).get("link"); if (l) setLink(l); }, []);

  async function gerar() {
    setErro(""); setTexto(""); setResumo(null);
    const l = link.trim().split("/").filter(Boolean).pop() || "";
    try {
      setAndamento("Contando respostas…");
      const r = await chamar({ senha, link: l, passo: "resumo" });
      setResumo(r);
      const secoes = [];
      for (const [i, t] of r.territorios.entries()) {
        setAndamento(`Consolidando tema ${i + 1} de ${r.territorios.length}…`);
        let s;
        try { s = (await chamar({ senha, link: l, passo: t })).secao; }
        catch { s = (await chamar({ senha, link: l, passo: t })).secao; } // uma nova tentativa
        secoes.push(s);
        setTexto(secoes.join("\n\n"));
      }
      setAndamento("Escrevendo o fechamento…");
      const fim = (await chamar({ senha, link: l, passo: "fechamento", secoes: secoes.join("\n\n") })).secao;
      setAndamento("Escrevendo a abertura…");
      const vg = (await chamar({ senha, link: l, passo: "visao_geral", secoes: [...secoes, fim].join("\n\n") })).secao;
      setTexto([vg, ...secoes, fim].filter(Boolean).join("\n\n"));
      setAndamento("");
    } catch (e) {
      setErro(e.message); setAndamento("");
    }
  }

  async function apresentar() {
    setErro(""); setAndamento("Montando a apresentação…");
    try {
      const l = link.trim().split("/").filter(Boolean).pop() || "";
      const d = await chamar({ link: l, passo: "apresentacao", secoes: texto });
      localStorage.setItem("apresentacao_escuta", JSON.stringify(d));
      window.open("/admin/apresentacao", "_blank");
    } catch (e) { setErro(e.message); }
    setAndamento("");
  }

  function baixar() {
    const cab = `# Consolidado · ${resumo?.organizacao || ""}\n\n${resumo?.modelo || ""} · ${resumo?.pessoas} pessoas com respostas, ${resumo?.concluidas} conversas concluídas.\n\n`;
    const url = URL.createObjectURL(new Blob([cab + texto], { type: "text/markdown;charset=utf-8" }));
    const a = document.createElement("a"); a.href = url; a.download = "consolidado.md"; a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <main>
      <h1>Consolidado da escuta</h1>
      <div className="cartao">
        <p className="suave">Só para o facilitador. A apresentação para a organização só é gerada a partir de 5 pessoas com respostas.</p>
        <input placeholder="Link da escuta (ou o código final do link)" value={link} onChange={(e) => setLink(e.target.value)} />
        <div className="linha">
          <button disabled={!!andamento || !link} onClick={gerar}>Gerar consolidado</button>
          {texto && !andamento && <button className="secundario" onClick={baixar}>Baixar arquivo</button>}
          {texto && !andamento && <button className="secundario" onClick={apresentar}>Gerar apresentação</button>}
        </div>
        {andamento && <p className="suave" style={{ marginTop: 10 }}>{andamento}</p>}
        {erro && <p className="erro">{erro}</p>}
      </div>
      {resumo && (
        <div className="cartao">
          <p><b>{resumo.organizacao}</b> · {resumo.modelo}</p>
          <p>{resumo.pessoas} pessoas com respostas. {resumo.concluidas} conversas concluídas.</p>
          {resumo.pessoas < (resumo.minimo || 5) && <p className="erro">Menos de {resumo.minimo || 5} pessoas responderam. Com tão poucas, os trechos permitem reconhecer quem disse o quê. Não compartilhe este consolidado com a organização.</p>}
          {resumo.graves > 0 && <p className="erro">Há {resumo.graves} resposta(s) com relato grave. Elas ficam fora do consolidado. Fale comigo sobre como tratar.</p>}
        </div>
      )}
      {texto && <p className="suave">Documento interno: os trechos em "De onde veio" são só para você e não vão para a apresentação.</p>}
      {texto && <div className="cartao" style={{ whiteSpace: "pre-wrap" }}>{texto}</div>}
    </main>
  );
}

export default function Pagina() {
  return <Entrada><Consolidado /></Entrada>;
}
