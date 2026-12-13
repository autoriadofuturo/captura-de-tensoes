"use client";
import { useEffect, useState } from "react";

// Envolve as páginas de administração: só mostra o conteúdo depois de entrar.
export default function Entrada({ children }) {
  const [estado, setEstado] = useState(null);
  const [senha, setSenha] = useState("");
  const [codigo, setCodigo] = useState("");
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => { fetch("/api/admin/entrar").then((r) => r.json()).then(setEstado).catch(() => setEstado({ logado: false })); }, []);

  if (!estado) return <main><p className="suave">Carregando…</p></main>;
  if (estado.logado) return children;

  async function entrar() {
    setErro(""); setOcupado(true);
    const r = await fetch("/api/admin/entrar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ senha: senha.trim(), codigo: codigo.trim() }) });
    const d = await r.json().catch(() => ({}));
    setOcupado(false);
    if (!r.ok) { setErro(d.erro || "Não foi possível entrar."); return; }
    setEstado({ ...estado, logado: true });
  }

  return (
    <main>
      <h1>Área do facilitador</h1>
      <div className="cartao">
        <input type="password" placeholder="Senha de administração" value={senha} onChange={(e) => setSenha(e.target.value)} />
        {estado.segundo_fator && (<>
          <div style={{ height: 8 }} />
          <input inputMode="numeric" autoComplete="one-time-code" placeholder="Código de 6 dígitos do app autenticador" value={codigo} onChange={(e) => setCodigo(e.target.value)} />
        </>)}
        <div className="linha"><button disabled={ocupado || !senha || (estado.segundo_fator && codigo.length < 6)} onClick={entrar}>Entrar</button></div>
        {erro && <p className="erro">{erro}</p>}
        {!estado.segundo_fator && <p className="suave" style={{ marginTop: 10 }}>Segundo fator ainda não configurado. <a href="/admin/segundo-fator">Configurar</a></p>}
      </div>
    </main>
  );
}
