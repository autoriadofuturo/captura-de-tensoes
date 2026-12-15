"use client";
import { useEffect, useState } from "react";
import Entrada from "../../entrada";

async function chamar(corpo) {
  const r = await fetch("/api/admin/escutas", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.erro || "Algo deu errado.");
  return d;
}

const VAZIO = { nome: "", modelo: "escuta_previa", uso: "", relatorio_abertura: "", relatorio_fechamento: "", prazo: "", dominios: "", total: "", grupos: "", contexto: "", contratante_nome: "", contratante_email: "", acesso: "codigo", recado_contratante: "", encontro_nome: "", encontro_data: "" };

function Nova() {
  const [modelos, setModelos] = useState([]);
  const [f, setF] = useState(VAZIO);
  const [criada, setCriada] = useState("");
  const [pedido, setPedido] = useState("");
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const base = typeof window !== "undefined" ? window.location.origin : "";
  async function acao(fn) {
    setErro(""); setOcupado(true);
    try { await fn(); } catch (e) { setErro(e.message); } finally { setOcupado(false); }
  }
  const campo = (k) => ({ value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }) });
  useEffect(() => { acao(async () => setModelos((await chamar({ acao: "listar" })).modelos)); }, []);

  return (
    <main>
      <h1>Nova escuta</h1>
      {criada && <div className="cartao"><p><b>Escuta criada em teste.</b> Simule em Escutas e envie o link para a contratante testar. Quando estiver aprovada, clique em "Validar e tornar oficial": o teste é apagado e a escuta fica pronta para abrir.</p><p style={{ wordBreak: "break-all" }}>Link para a contratante confirmar: <b>{base}/pedido/{pedido}</b></p><p style={{ wordBreak: "break-all" }}>Link da escuta (o mesmo para teste e para as pessoas): <b>{base}/r/{criada}</b></p><div className="linha"><a href="/admin/escutas"><button>Ver escutas</button></a></div></div>}
      <div className="cartao">
        <p><b>Organização</b></p>
        <input placeholder="Nome que as pessoas vão ver" {...campo("nome")} />
        <p style={{ marginTop: 12 }}><b>Modelo</b></p>
        <select {...campo("modelo")}>{modelos.map((m) => <option key={m.chave} value={m.chave}>{m.nome}</option>)}</select>
        {modelos.find((m) => m.chave === f.modelo)?.contexto && (<>
          <p style={{ marginTop: 12 }}><b>{modelos.find((m) => m.chave === f.modelo).contexto.rotulo}</b></p>
          <p className="suave">{modelos.find((m) => m.chave === f.modelo).contexto.ajuda}</p>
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
        <p style={{ marginTop: 12 }}><b>Como as pessoas entram</b></p>
        <p className="suave">Com código: a pessoa informa o e-mail de trabalho e recebe um código. Garante uma resposta por pessoa, com mais passos. Direto: o link abre a conversa. Mais simples, mas quem tiver o link pode responder. Bom para grupos pequenos, com pouco tempo e link enviado só ao grupo.</p>
        <select {...campo("acesso")}><option value="codigo">Com código por e-mail</option><option value="direto">Direto pelo link</option></select>
        {f.acesso === "codigo" && (<>
        <p style={{ marginTop: 12 }}><b>Domínio dos e-mails</b></p>
        <p className="suave">A parte depois do @. Mais de um? Separe por vírgula. Só quem tem e-mail desses domínios entra.</p>
        <input placeholder="empresa.com.br" {...campo("dominios")} />
        </>)}
        <p style={{ marginTop: 12 }}><b>Grupos</b></p>
        <p className="suave">Um grupo por linha. Se já souber o número de pessoas, escreva assim: nome; número. Se não souber, escreva só o nome: a contratante preenche pelo link de confirmação. Cada grupo precisa de 5 pessoas ou mais. Para um grupo só, deixe a lista vazia e informe o total, ou deixe o total vazio para a contratante preencher.</p>
        <input type="number" placeholder="Total de pessoas" {...campo("total")} />
        <div style={{ height: 8 }} />
        <textarea placeholder={"Liderança\nOperação\nComercial"} {...campo("grupos")} />
        <p className="suave" style={{ marginTop: 6 }}>Ou suba um arquivo CSV ou de texto, com uma linha por grupo: nome do grupo e, se souber, o número de pessoas, separados por ponto e vírgula ou vírgula. Uma linha de cabeçalho é ignorada.</p>
        <input type="file" accept=".csv,.txt,text/csv,text/plain" onChange={async (e) => {
          const arq = e.target.files?.[0]; if (!arq) return;
          const linhas = (await arq.text()).replace(/^\uFEFF/, "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
          const grupos = linhas.map((l) => l.split(/[;,\t]/).map((x) => x.trim().replace(/^"|"$/g, ""))).filter(([nome, n]) => nome && !(/^(grupo|nome|área|area)$/i.test(nome) && (!n || isNaN(Number(n)))))
            .map(([nome, n]) => (n && /^\d+$/.test(n) ? `${nome}; ${n}` : nome));
          setF({ ...f, grupos: grupos.join("\n") });
          e.target.value = "";
        }} />
        <p style={{ marginTop: 12 }}><b>Encontro que a escuta prepara</b></p>
        <p className="suave">Use o nome oficial, como a organização chama o encontro. Aparece na página de confirmação da contratante.</p>
        <input placeholder="Nome oficial do encontro" {...campo("encontro_nome")} />
        <div style={{ height: 8 }} />
        <input type="date" {...campo("encontro_data")} />
        <p style={{ marginTop: 12 }}><b>Recado para a contratante (opcional)</b></p>
        <p className="suave">Aparece na página de confirmação, logo acima dos grupos. Explique quem responde à escuta e por quê, por exemplo quando a escuta inclui mais gente do que o encontro.</p>
        <textarea {...campo("recado_contratante")} />
        <p style={{ marginTop: 12 }}><b>Contratante (opcional)</b></p>
        <input placeholder="Nome" {...campo("contratante_nome")} />
        <div style={{ height: 8 }} />
        <input placeholder="E-mail" {...campo("contratante_email")} />
        <div className="linha"><button disabled={ocupado} onClick={() => acao(async () => {
          const d = await chamar({ acao: "criar", ...f }); setCriada(d.link); setPedido(d.pedido); if (d.aviso) setErro(d.aviso); setF(VAZIO); window.scrollTo(0, 0);
        })}>Criar escuta</button></div>
                {erro && <p className="erro">{erro}</p>}
      </div>
    </main>
  );
}

export default function Pagina() {
  return <Entrada><Nova /></Entrada>;
}
