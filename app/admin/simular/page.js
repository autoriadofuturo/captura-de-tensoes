"use client";
import { useEffect, useState } from "react";
import Entrada from "../entrada";

// Simulação da escuta dentro da área do facilitador: a conversa aparece numa moldura de celular.
function Simular() {
  const [link, setLink] = useState("");
  const [versao, setVersao] = useState(0);
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => { setLink(new URLSearchParams(window.location.search).get("link") || ""); }, []);

  async function nova() {
    setErro(""); setOcupado(true);
    const r = await fetch("/api/admin/simular", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ link }) });
    const d = await r.json().catch(() => ({}));
    setOcupado(false);
    if (!r.ok) { setErro(d.erro || "Algo deu errado."); return; }
    setVersao((v) => v + 1);
  }

  return (
    <main>
      <h1>Simular escuta</h1>
      <p className="suave">Você responde como uma pessoa do grupo, sem e-mail nem código. Tudo o que for respondido aqui é apagado quando você validar o teste.</p>
      <div className="linha"><button disabled={ocupado || !link} onClick={nova}>{versao ? "Recomeçar do zero" : "Começar simulação"}</button></div>
      {erro && <p className="erro">{erro}</p>}
      {versao > 0 && (
        <div className="celular">
          <iframe key={versao} src={`/r/${link}`} title="Simulação da escuta" />
        </div>
      )}
    </main>
  );
}

export default function Pagina() {
  return <Entrada><Simular /></Entrada>;
}
