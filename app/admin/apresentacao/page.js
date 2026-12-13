"use client";
import { useEffect, useRef, useState } from "react";
import Entrada from "../entrada";
import { montarDeck } from "@/lib/molde";

function Apresentacao() {
  const [slides, setSlides] = useState(null);
  const [escala, setEscala] = useState(0.4);
  const caixa = useRef(null);

  useEffect(() => {
    try {
      const d = JSON.parse(localStorage.getItem("apresentacao_escuta") || "null");
      if (d) setSlides(montarDeck(d));
    } catch {}
    const ajustar = () => setEscala(Math.min(1, ((caixa.current?.clientWidth || 800) - 4) / 1920));
    ajustar();
    window.addEventListener("resize", ajustar);
    return () => window.removeEventListener("resize", ajustar);
  }, []);

  if (!slides) return <main><p>Nenhuma apresentação gerada. Gere a partir da página do Consolidado.</p></main>;
  return (
    <div className="deck-pagina" ref={caixa}>
      <div className="deck-barra">
        <p><b>Apresentação</b> · Clique em qualquer texto para corrigir. Depois, salve em PDF.</p>
        <button onClick={() => window.print()}>Salvar em PDF</button>
      </div>
      <p className="suave deck-dica">Na janela de impressão, escolha "Salvar como PDF" e deixe as margens em "Nenhuma".</p>
      {slides.map((html, i) => (
        <div key={i} className="deck-moldura" style={{ height: 1080 * escala }}>
          <div className="deck-slide" style={{ transform: `scale(${escala})` }} contentEditable suppressContentEditableWarning dangerouslySetInnerHTML={{ __html: html }} />
        </div>
      ))}
    </div>
  );
}

export default function Pagina() {
  return <Entrada><Apresentacao /></Entrada>;
}
