"use client";
import { useEffect, useState } from "react";

// Envolve as páginas de administração: só mostra o conteúdo depois de entrar.
export default function Entrada({ children }) {
  const [estado, setEstado] = useState(null);
  const [senha, setSenha] = useState("");
  const [codigo, setCodigo] = useState("");
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const rota = typeof window !== "undefined" ? window.location.pathname.replace(/\/$/, "") : "";

  useEffect(() => { fetch("/api/admin/entrar").then((r) => r.json()).then(setEstado).catch(() => setEstado({ logado: false })); }, []);

  if (!estado) return <main><p className="suave">Carregando…</p></main>;
  if (estado.logado) return (<>
    <nav className="admin-nav">
      <div className="admin-menu">
        <a href="/admin/escutas" className={rota === "/admin/escutas" ? "ativo" : ""}>Escutas</a>
        <a href="/admin/escutas/nova" className={rota === "/admin/escutas/nova" ? "ativo" : ""}>Nova escuta</a>
        <a href="/admin/encontros" className={rota.startsWith("/admin/encontros") ? "ativo" : ""}>Encontros</a>
      </div>
      <button className="secundario" onClick={async () => { await fetch("/api/admin/entrar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sair: true }) }); window.location.href = "/admin/escutas"; }}>Sair</button>
    </nav>
    {children}
  </>);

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
        <p><b>Senha de administração</b></p>
        <p className="suave">A senha que você guardou no Google Senhas com o usuário "admin".</p>
        <input type="password" autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} />
        {estado.segundo_fator && (<>
          <p style={{ marginTop: 16 }}><b>Código do Google Authenticator</b></p>
          <p className="suave">Abra o app no celular e digite os 6 números da linha "Autoria do Futuro". Eles mudam a cada 30 segundos.</p>
          <input inputMode="numeric" autoComplete="off" name="codigo-autenticador" maxLength={6} placeholder="000000"
            style={{ letterSpacing: 6, fontSize: 22, maxWidth: 200 }}
            value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, "").slice(0, 6))} />
        </>)}
        <div className="linha"><button disabled={ocupado || !senha || (estado.segundo_fator && codigo.length < 6)} onClick={entrar}>Entrar</button></div>
        {erro && <p className="erro">{erro}</p>}
        {!estado.segundo_fator && <p className="suave" style={{ marginTop: 10 }}>Segundo fator ainda não configurado. <a href="/admin/segundo-fator">Configurar</a></p>}
      </div>
    </main>
  );
}
