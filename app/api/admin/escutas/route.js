// Setup das escutas pelo facilitador: listar, criar, abrir e fechar. Protegido por ADMIN_SENHA.
import { randomBytes } from "node:crypto";
import { db, hoje } from "@/lib/db";
import { MODELOS } from "@/lib/modelos";
import { adminLogado } from "@/lib/admin";
import { erro } from "@/lib/sessao";
import { assinaturaPedido } from "@/lib/cripto";

const MINIMO_GRUPO = 5;
const LETRAS = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function novoLink() {
  return [...randomBytes(12)].map((b) => LETRAS[b % LETRAS.length]).join("");
}

// Nome e data do encontro (colunas novas; se ainda não existirem no banco, a gravação falha sem afetar o resto).
function encontro(c) {
  const d = String(c.encontro_data || "");
  return { encontro_nome: String(c.encontro_nome || "").trim().slice(0, 200) || null, encontro_data: /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null };
}

async function listar() {
  const { data: orgs } = await db().from("organizacoes").select("id,nome,link,prazo,estado,modelo,uso,contexto,acesso,relatorio_abertura,relatorio_fechamento").neq("estado", "apagada").order("prazo", { ascending: false });
  const { data: sessoes } = await db().from("sessoes").select("organizacao_id,estado");
  const { data: recortes } = await db().from("recortes").select("organizacao_id,pessoas");
  const { data: grupos } = await db().from("grupos").select("organizacao_id");
  // O recado à contratante fica numa coluna nova; se ela ainda não existir no banco, segue sem ele.
  const { data: recados } = await db().from("organizacoes").select("id,recado_contratante,encontro_nome,encontro_data,contratante_nome,contratante_email");
  return (orgs || []).map((o) => {
    const s = (sessoes || []).filter((x) => x.organizacao_id === o.id);
    const temRecortes = (recortes || []).some((r) => r.organizacao_id === o.id);
    const pedido_pendente = !temRecortes && (grupos || []).some((g) => g.organizacao_id === o.id);
    const extra = (recados || []).find((r) => r.id === o.id) || {};
    return { ...o, recado_contratante: extra.recado_contratante || "", encontro_nome: extra.encontro_nome || "", encontro_data: extra.encontro_data || "", contratante_nome: extra.contratante_nome || "", contratante_email: extra.contratante_email || "", pedido_pendente, pedido: o.estado === "rascunho" ? `${o.link}.${assinaturaPedido(o.link)}` : null, modelo_nome: MODELOS[o.modelo]?.nome || o.modelo, pessoas: (recortes || []).filter((r) => r.organizacao_id === o.id).reduce((t, r) => t + (r.pessoas || 0), 0), iniciadas: s.length, concluidas: s.filter((x) => x.estado === "concluida").length };
  });
}

export async function POST(req) {
  const c = await req.json().catch(() => ({}));
  if (!(await adminLogado())) return erro("Entre de novo na área do facilitador.", 401);

  if (c.acao === "listar") return Response.json({ escutas: await listar(), modelos: Object.entries(MODELOS).map(([k, m]) => ({ chave: k, nome: m.nome, uso: m.uso, contexto: m.contexto || { rotulo: "O que foi vivido", ajuda: "Um parágrafo, sem nomes. A IA usa só para perguntar sobre momentos concretos." } })) });

  // Apagar a escuta: remove a organização e, em cascata, tudo o que é dela (respostas, grupos, domínios, uso).
  // Exige digitar o nome da escuta, para não apagar por engano.
  if (c.acao === "apagar") {
    const { data: org } = await db().from("organizacoes").select("id,nome").eq("link", String(c.link || "")).maybeSingle();
    if (!org) return erro("Escuta não encontrada.", 404);
    if (String(c.confirmacao || "").trim().toLowerCase() !== org.nome.trim().toLowerCase()) return erro("Digite o nome da escuta exatamente como aparece, para confirmar.");
    const { error } = await db().from("organizacoes").delete().eq("id", org.id);
    if (error) return erro("Não consegui apagar agora. Tente de novo.", 500);
    return Response.json({ escutas: await listar() });
  }

  // Validar o teste: apaga tudo o que foi respondido durante o teste e deixa a escuta pronta para ser aberta.
  if (c.acao === "validar") {
    const { data: org } = await db().from("organizacoes").select("id,estado").eq("link", String(c.link || "")).maybeSingle();
    if (!org) return erro("Escuta não encontrada.", 404);
    if (org.estado !== "rascunho") return erro("Só uma escuta em teste pode ser validada.");
    const { count: nRecortes } = await db().from("recortes").select("id", { count: "exact", head: true }).eq("organizacao_id", org.id);
    if (!nRecortes) return erro("A contratante ainda não confirmou o número de pessoas dos grupos.");
    await db().from("sessoes").delete().eq("organizacao_id", org.id);
    await db().from("ingressos_pendentes").delete().eq("organizacao_id", org.id);
    await db().from("ingressos_emitidos").delete().eq("organizacao_id", org.id);
    await db().from("organizacoes").update({ estado: "fechada" }).eq("id", org.id);
    return Response.json({ escutas: await listar() });
  }

  if (c.acao === "estado") {
    if (!["aberta", "fechada", "rascunho"].includes(c.estado)) return erro("Estado inválido.");
    if (c.estado === "rascunho") {
      // Só volta para teste quem ainda não tem respostas: validar o teste apaga tudo.
      const { data: org } = await db().from("organizacoes").select("id").eq("link", String(c.link || "")).maybeSingle();
      const { count } = await db().from("sessoes").select("id", { count: "exact", head: true }).eq("organizacao_id", org?.id);
      if (count) return erro("Esta escuta já tem respostas e não pode voltar para teste.");
    }
    await db().from("organizacoes").update({ estado: c.estado }).eq("link", String(c.link || ""));
    return Response.json({ escutas: await listar() });
  }

  if (c.acao === "editar") {
    const prazo = String(c.prazo || "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(prazo)) return erro("Informe o prazo.");
    const uso = String(c.uso || "").trim();
    if (!uso) return erro("Diga para que as respostas serão usadas.");
    await db().from("organizacoes").update({
      prazo, uso: uso.slice(0, 600), acesso: c.acesso === "direto" ? "direto" : "codigo", contexto: String(c.contexto || "").trim().slice(0, 4000) || null,
      relatorio_abertura: String(c.relatorio_abertura || "").trim().slice(0, 2000) || null,
      relatorio_fechamento: String(c.relatorio_fechamento || "").trim().slice(0, 2000) || null,
    }).eq("link", String(c.link || ""));
    const extras = await db().from("organizacoes").update({
      recado_contratante: String(c.recado_contratante || "").trim().slice(0, 2000) || null,
      contratante_nome: String(c.contratante_nome || "").trim() || null,
      contratante_email: String(c.contratante_email || "").trim().toLowerCase() || null,
      ...encontro(c),
    }).eq("link", String(c.link || ""));
    if (extras.error) return erro(`O resto foi salvo, mas o encontro, o recado e a contratante não. O banco respondeu: ${extras.error.message}`, 500);
    return Response.json({ escutas: await listar() });
  }

  if (c.acao === "criar") {
    const nome = String(c.nome || "").trim();
    if (!nome) return erro("Informe o nome da organização.");
    if (!MODELOS[c.modelo]) return erro("Escolha o modelo de escuta.");
    const prazo = String(c.prazo || "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(prazo) || prazo < hoje()) return erro("Informe um prazo de hoje em diante.");
    const dominios = String(c.dominios || "").toLowerCase().split(/[\s,;]+/).map((d) => d.replace(/^@/, "").trim()).filter(Boolean);
    const uso = String(c.uso || "").trim();
    if (!uso) return erro("Diga para que as respostas serão usadas.");
    const acesso = c.acesso === "direto" ? "direto" : "codigo";
    if (acesso === "codigo" && !dominios.length) return erro("Informe o domínio dos e-mails (ex.: empresa.com.br).");
    if (dominios.some((d) => !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(d))) return erro("Confira os domínios de e-mail (ex.: empresa.com.br).");

    // Grupos: uma linha por grupo, "nome; pessoas". Sem número, o grupo fica para a contratante preencher.
    // Vazio = um grupo só, com o total (ou com o total a preencher pela contratante).
    let grupos = String(c.grupos || "").split("\n").map((l) => l.trim()).filter(Boolean).map((l) => {
      const [rotulo, n] = l.split(";").map((x) => x.trim());
      return { rotulo, pessoas: n ? Number(n) : null };
    });
    if (!grupos.length) grupos = [{ rotulo: "Todas as pessoas", pessoas: String(c.total || "").trim() ? Number(c.total) : null }];
    if (grupos.some((g) => !g.rotulo || (g.pessoas !== null && !Number.isInteger(g.pessoas)))) return erro("Cada grupo precisa de nome. Se já souber o número de pessoas, separe com ponto e vírgula.");
    const pendente = grupos.some((g) => g.pessoas === null);
    const pequenos = pendente ? [] : grupos.filter((g) => g.pessoas < MINIMO_GRUPO);
    if (pequenos.length) return erro(`Grupos com menos de ${MINIMO_GRUPO} pessoas identificam quem respondeu. Junte estes com outros: ${pequenos.map((g) => g.rotulo).join(", ")}.`);

    const { data: org, error } = await db().from("organizacoes").insert({
      nome, link: novoLink(), prazo, modelo: c.modelo, estado: "rascunho", acesso,
      contexto: String(c.contexto || "").trim().slice(0, 4000) || null,
      uso: uso.slice(0, 600),
      relatorio_abertura: String(c.relatorio_abertura || "").trim().slice(0, 2000) || null,
      relatorio_fechamento: String(c.relatorio_fechamento || "").trim().slice(0, 2000) || null,
      contratante_nome: String(c.contratante_nome || "").trim() || null,
      contratante_email: String(c.contratante_email || "").trim().toLowerCase() || null,
    }).select("id,link").single();
    if (error) return erro("Não consegui criar agora. Tente de novo.", 500);
    if (dominios.length) await db().from("dominios").insert(dominios.map((d) => ({ organizacao_id: org.id, dominio: d })));
    const extras = await db().from("organizacoes").update({ ...encontro(c), recado_contratante: String(c.recado_contratante || "").trim().slice(0, 2000) || null }).eq("id", org.id);
    const avisoExtras = extras.error ? `A escuta foi criada, mas o encontro e o recado não foram salvos. O banco respondeu: ${extras.error.message}` : "";
    if (pendente) await db().from("grupos").insert(grupos.map((g) => ({ organizacao_id: org.id, nivel: g.rotulo, area: g.rotulo, pessoas: g.pessoas || 0 })));
    else await db().from("recortes").insert(grupos.map((g) => ({ organizacao_id: org.id, nivel: g.rotulo, rotulo: g.rotulo, pessoas: g.pessoas })));
    return Response.json({ aviso: avisoExtras, link: org.link, pedido: `${org.link}.${assinaturaPedido(org.link)}`, pendente, escutas: await listar() });
  }
  return erro("Ação inválida.");
}
