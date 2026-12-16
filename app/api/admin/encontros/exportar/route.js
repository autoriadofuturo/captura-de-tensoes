// Exportação do encontro para Excel: abas "Tela", "Completa" e "Precisa de aprofundamento".
// A base de contexto das situações nunca é exportada.
import ExcelJS from "exceljs";
import { db } from "@/lib/db";
import { adminLogado } from "@/lib/admin";
import { faseDaSessao } from "@/lib/sala";

const STATUS = ["aguardando resposta", "aceito", "recusado", "contraproposta", "responde até"];
const ETAPAS = { 1: "situação", 2: "situação desejada", 3: "o que precisa acontecer", 4: "detalhe dos itens", 5: "responsável e prazo", 6: "revisão" };
const dataBr = (d) => (d ? String(d).split("-").reverse().join("/") : "");
const PAPEL = { consentir: "precisa dizer sim", alinhar: "precisa ser alinhado" };

function formatar(aba, larguras, statusCol) {
  aba.columns.forEach((c, i) => { c.width = larguras[i] || 20; c.alignment = { wrapText: true, vertical: "top" }; });
  const cab = aba.getRow(1);
  cab.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 12 };
  cab.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0B1A2B" } };
  cab.alignment = { wrapText: true, vertical: "middle" };
  aba.views = [{ state: "frozen", ySplit: 1 }];
  aba.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: aba.columns.length } };
  if (statusCol) {
    const ultima = Math.max(2, aba.rowCount) + 50; // calculado antes: a validação cria linhas e aumentaria o total
    for (let r = 2; r <= ultima; r++) {
      aba.getCell(r, statusCol).dataValidation = { type: "list", allowBlank: true, formulae: [`"${STATUS.join(",")}"`] };
    }
  }
}

export async function GET(req) {
  if (!(await adminLogado())) return new Response("Entre de novo na área do facilitador.", { status: 401 });
  const id = new URL(req.url).searchParams.get("id") || "";
  const { data: e } = await db().from("encontros").select("*").eq("id", id).maybeSingle();
  if (!e) return new Response("Encontro não encontrado.", { status: 404 });
  const [{ data: sits }, { data: trabs }, { data: sessoes }, { data: rodadas }] = await Promise.all([
    db().from("situacoes").select("id,codigo,titulo,descricao,origem").eq("encontro_id", id),
    db().from("trabalhos").select("*").eq("encontro_id", id),
    db().from("sessoes_sala").select("id,rodada_id,extensao_usada,extensao_ate").eq("encontro_id", id),
    db().from("rodadas").select("*").eq("encontro_id", id),
  ]);
  const sit = (sid) => (sits || []).find((s) => s.id === sid) || {};
  const linhas = [];
  for (const t of (trabs || []).filter((x) => x.atual)) {
    const s = sit(t.situacao_id);
    const ses = (sessoes || []).find((x) => x.id === t.sessao_id) || {};
    const rod = (rodadas || []).find((x) => x.id === ses.rodada_id) || {};
    const statusTrab = t.status === "enviado" ? "enviado" : faseDaSessao(rod, ses) === "encerrada" ? `encerrado pelo tempo · etapa ${t.etapa} (${ETAPAS[t.etapa] || ""})` : `em andamento · etapa ${t.etapa}`;
    const itens = (t.itens || []).filter((i) => (i.texto_final || "").trim());
    for (const i of itens) {
      const dests = (i.destinatarios || []).filter((d) => d.nome);
      for (const d of dests.length ? dests : [{ nome: "", papel: null }]) {
        linhas.push({
          para: d.nome, codigo: s.codigo, titulo: s.titulo, situacao: `${s.codigo} · ${s.titulo}`, origem: s.origem || "", rodada: t.rodada_numero,
          desejada: t.situacao_desejada || "", tipo: i.tipo || "não definido", original: i.texto_original || "", devolucao: [i.devolucao_ia, i.pergunta_ia].filter(Boolean).join(" "),
          classificacao: (i.classificacao_ia || "").replace("juizo_ou_queixa", "juízo ou queixa"), texto: i.texto_final, papel: i.tipo === "proposta" ? PAPEL[d.papel] || "" : "",
          condicao: i.condicao || "", prazo: dataBr(i.prazo), prazoOrd: i.prazo || "9999", responsavel: t.responsavel || "", prazoSit: dataBr(t.prazo_situacao),
          status: i.status_resposta || "aguardando resposta", statusTrab, tempo: rod.duracao_min || "", extensao: ses.extensao_usada ? "sim" : "não",
        });
      }
    }
  }
  linhas.sort((a, b) => a.para.localeCompare(b.para, "pt-BR") || a.prazoOrd.localeCompare(b.prazoOrd));

  const wb = new ExcelJS.Workbook();
  const tela = wb.addWorksheet("Tela");
  tela.columns = ["Para quem / com quem", "Situação", "Tipo", "Texto", "Prazo", "Responsável pela situação", "Status", "Observação"].map((h) => ({ header: h }));
  for (const l of linhas) tela.addRow([l.para, l.situacao, l.tipo, l.texto, l.prazo, l.responsavel, l.status, ""]);
  formatar(tela, [26, 30, 12, 60, 12, 24, 22, 30], 7);
  tela.eachRow((r, n) => { if (n > 1) r.font = { size: 14 }; });

  const comp = wb.addWorksheet("Completa");
  comp.columns = ["Código", "Título", "Origem", "Rodada", "Situação desejada", "Tipo", "Texto original", "Devolução da IA", "Classificação da IA", "Texto final", "Destinatário", "Papel", "Condição de satisfação", "Prazo do item", "Responsável", "Prazo da situação", "Status", "Observação", "Status do trabalho", "Tempo da rodada (min)", "Pediu mais 1 minuto"].map((h) => ({ header: h }));
  for (const l of linhas) comp.addRow([l.codigo, l.titulo, l.origem, l.rodada, l.desejada, l.tipo, l.original, l.devolucao, l.classificacao, l.texto, l.para, l.papel, l.condicao, l.prazo, l.responsavel, l.prazoSit, l.status, "", l.statusTrab, l.tempo, l.extensao]);
  // Trabalhos sem nenhum item (ex.: encerrados pelo tempo antes da tela 3) também aparecem, para nada se perder.
  for (const t of (trabs || []).filter((x) => x.atual && !(x.itens || []).some((i) => (i.texto_final || "").trim()))) {
    const s = sit(t.situacao_id);
    const ses = (sessoes || []).find((x) => x.id === t.sessao_id) || {};
    const rod = (rodadas || []).find((x) => x.id === ses.rodada_id) || {};
    comp.addRow([s.codigo, s.titulo, s.origem || "", t.rodada_numero, t.situacao_desejada || "", "", "", "", "", "", "", "", "", "", t.responsavel || "", dataBr(t.prazo_situacao), "", "", t.status === "enviado" ? "enviado" : `encerrado pelo tempo · etapa ${t.etapa} (${ETAPAS[t.etapa] || ""})`, rod.duracao_min || "", ses.extensao_usada ? "sim" : "não"]);
  }
  formatar(comp, [9, 28, 10, 8, 40, 12, 40, 40, 14, 40, 24, 18, 30, 12, 22, 12, 20, 24, 30, 10, 10], 17);

  const ap = wb.addWorksheet("Precisa de aprofundamento");
  ap.columns = ["Código", "Título", "Descrição", "Origem", "Rodada", "Pergunta de entendimento", "Resposta da IA"].map((h) => ({ header: h }));
  for (const t of (trabs || []).filter((x) => x.trocada)) {
    const s = sit(t.situacao_id);
    ap.addRow([s.codigo, s.titulo, s.descricao, s.origem || "", t.rodada_numero, t.pergunta_entendimento || "", t.resposta_entendimento || ""]);
  }
  formatar(ap, [9, 30, 60, 10, 8, 40, 60]);

  const buf = await wb.xlsx.writeBuffer();
  const nome = `${e.cliente} - ${e.nome}`.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9 -]/g, "").trim().slice(0, 80) || "encontro";
  return new Response(buf, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${nome}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}

export const dynamic = "force-dynamic";
