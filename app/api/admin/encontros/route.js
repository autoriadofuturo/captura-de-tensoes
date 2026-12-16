// Administração dos encontros com dinâmica em sala. Protegido pelo login do facilitador.
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { adminLogado } from "@/lib/admin";
import { erro } from "@/lib/sessao";
import { lerSituacoes, rodadasPossiveis, tabelaDeTempos, rodadaViva, faseDaSessao, JANELA_S, EXTRA_S, FOLGA_S } from "@/lib/sala";

const LETRAS = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const novoLink = () => [...randomBytes(10)].map((b) => LETRAS[b % LETRAS.length]).join("");
const txt = (v, n) => String(v ?? "").trim().slice(0, n);
const inteiro = (v, min, max, padrao) => { const n = parseInt(v, 10); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : padrao; };
const dataOk = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(String(d || "")) ? d : null);

async function listar() {
  const { data: encontros } = await db().from("encontros").select("id,cliente,nome,data,status,link").order("data", { ascending: false, nullsFirst: false });
  const { data: sits } = await db().from("situacoes").select("encontro_id");
  return (encontros || []).map((e) => ({ ...e, situacoes: (sits || []).filter((s) => s.encontro_id === e.id).length }));
}

// Fecha a rodada aberta cujo tempo máximo já passou (ninguém mais pode gravar nela).
async function fecharVencidas(encontroId) {
  const { data: abertas } = await db().from("rodadas").select("*").eq("encontro_id", encontroId).eq("status", "aberta");
  for (const r of abertas || []) {
    if (!rodadaViva(r)) {
      const fim = new Date(new Date(r.termina_em).getTime() + (JANELA_S + EXTRA_S + FOLGA_S) * 1000).toISOString();
      await db().from("rodadas").update({ status: "encerrada", encerrada_em: fim }).eq("id", r.id);
    }
  }
}

async function ver(id) {
  await fecharVencidas(id);
  const { data: e } = await db().from("encontros").select("*").eq("id", id).maybeSingle();
  if (!e) return null;
  const [{ data: situacoes }, { data: rodadas }, { data: sessoes }, { data: trabalhos }] = await Promise.all([
    db().from("situacoes").select("*").eq("encontro_id", id).order("prioridade").order("codigo"),
    db().from("rodadas").select("*").eq("encontro_id", id).order("numero"),
    db().from("sessoes_sala").select("id,rodada_id,extensao_usada,extensao_ate,criada_em").eq("encontro_id", id),
    db().from("trabalhos").select("id,sessao_id,situacao_id,rodada_numero,atual,trocada,etapa,status,pergunta_entendimento,resposta_entendimento,itens,situacao_desejada,responsavel,prazo_situacao").eq("encontro_id", id),
  ]);
  const sits = situacoes || [];
  const disponiveis = sits.filter((s) => s.status === "disponivel").length;
  const aberta = (rodadas || []).find((r) => r.status === "aberta") || null;
  const codigo = (sid) => sits.find((s) => s.id === sid)?.codigo || "?";
  const titulo = (sid) => sits.find((s) => s.id === sid)?.titulo || "";
  const naoIniciadas = (rodadas || []).filter((r) => r.status === "nao_iniciada").length;
  const cartoes = aberta
    ? (sessoes || []).filter((s) => s.rodada_id === aberta.id).map((s) => {
        const t = (trabalhos || []).find((x) => x.sessao_id === s.id && x.atual);
        const trocas = (trabalhos || []).filter((x) => x.sessao_id === s.id && x.trocada).length;
        const fase = faseDaSessao(aberta, s);
        return {
          codigo: t ? codigo(t.situacao_id) : null,
          titulo: t ? titulo(t.situacao_id) : "",
          etapa: t?.etapa || 0,
          itens: t?.itens?.length || 0,
          status: !t ? "aguardando situação" : t.status === "enviado" ? "enviado" : fase === "encerrada" ? "encerrado pelo tempo" : "trabalhando",
          extensao: s.extensao_usada,
          trocas,
          criada_em: s.criada_em,
        };
      }).sort((a, b) => String(a.criada_em).localeCompare(String(b.criada_em)))
    : [];
  const aprofundamento = (trabalhos || []).filter((t) => t.trocada).map((t) => ({
    codigo: codigo(t.situacao_id), titulo: titulo(t.situacao_id), rodada: t.rodada_numero,
    pergunta: t.pergunta_entendimento, resposta: t.resposta_entendimento, situacao_id: t.situacao_id,
    status_atual: sits.find((s) => s.id === t.situacao_id)?.status,
  }));
  const resumoRodadas = {};
  for (const t of trabalhos || []) {
    if (!t.atual) continue;
    const r = (resumoRodadas[t.rodada_numero] ||= { enviados: 0, tempo: 0 });
    if (t.status === "enviado") r.enviados++; else r.tempo++;
  }
  return {
    agora: new Date().toISOString(),
    encontro: e,
    situacoes: sits,
    rodadas: tabelaDeTempos(rodadas || [], e.rodadas_planejadas),
    aberta,
    proxima: (rodadas || []).filter((r) => r.status === "nao_iniciada").sort((a, b) => a.numero - b.numero)[0]?.numero || null,
    cartoes,
    aprofundamento,
    resumo_rodadas: resumoRodadas,
    contadores: {
      total: sits.length,
      disponiveis,
      possiveis_total: rodadasPossiveis(sits.length, e.reserva, e.grupos_previstos),
      possiveis_agora: rodadasPossiveis(disponiveis, e.reserva, e.grupos_previstos),
      nao_iniciadas: naoIniciadas,
      itens: (trabalhos || []).filter((t) => t.atual).reduce((n, t) => n + (t.itens?.length || 0), 0),
    },
  };
}

// Grava a tabela de tempos: só rodadas não iniciadas mudam; rodadas novas herdam o tempo da última.
async function gravarTempos(e, tempos) {
  const { data: atuais } = await db().from("rodadas").select("*").eq("encontro_id", e.id);
  const tabela = tabelaDeTempos(atuais || [], e.rodadas_planejadas);
  const pedido = Object.fromEntries((tempos || []).map((t) => [parseInt(t.numero, 10), inteiro(t.duracao_min, 1, 180, null)]));
  for (const r of tabela) {
    if (r.status && r.status !== "nao_iniciada") continue;
    const dur = pedido[r.numero] || r.duracao_min;
    if (r.id) await db().from("rodadas").update({ duracao_min: dur }).eq("id", r.id);
    else await db().from("rodadas").insert({ encontro_id: e.id, numero: r.numero, duracao_min: dur });
  }
  // Rodadas não iniciadas além das planejadas saem.
  await db().from("rodadas").delete().eq("encontro_id", e.id).eq("status", "nao_iniciada").gt("numero", e.rodadas_planejadas);
}

export async function POST(req) {
  const c = await req.json().catch(() => ({}));
  if (!(await adminLogado())) return erro("Entre de novo na área do facilitador.", 401);
  const acao = String(c.acao || "");

  if (acao === "listar") return Response.json({ encontros: await listar() });

  if (acao === "criar") {
    const cliente = txt(c.cliente, 120), nome = txt(c.nome, 200);
    if (!cliente || !nome) return erro("Informe a empresa e o nome do encontro.");
    const { data, error } = await db().from("encontros").insert({ cliente, nome, data: dataOk(c.data), link: novoLink() }).select("id").single();
    if (error) return erro(`Não consegui criar: ${error.message}`, 500);
    const e = { id: data.id, rodadas_planejadas: 3 };
    await gravarTempos(e, [{ numero: 1, duracao_min: 30 }, { numero: 2, duracao_min: 20 }, { numero: 3, duracao_min: 20 }]);
    return Response.json({ id: data.id });
  }

  const id = String(c.id || "");
  const { data: e } = await db().from("encontros").select("*").eq("id", id).maybeSingle();
  if (!e) return erro("Encontro não encontrado.", 404);

  if (acao === "ver") return Response.json(await ver(id));

  if (acao === "config") {
    const m = {
      cliente: txt(c.cliente, 120) || e.cliente,
      nome: txt(c.nome, 200) || e.nome,
      data: c.data === undefined ? e.data : dataOk(c.data),
      grupos_previstos: inteiro(c.grupos_previstos, 1, 20, e.grupos_previstos),
      reserva: inteiro(c.reserva, 0, 50, e.reserva),
      rodadas_planejadas: inteiro(c.rodadas_planejadas, 1, 20, e.rodadas_planejadas),
    };
    // Não dá para planejar menos rodadas do que as já iniciadas.
    const { data: iniciadas } = await db().from("rodadas").select("numero").eq("encontro_id", id).neq("status", "nao_iniciada");
    const maiorIniciada = Math.max(0, ...(iniciadas || []).map((r) => r.numero));
    if (m.rodadas_planejadas < maiorIniciada) m.rodadas_planejadas = maiorIniciada;
    const { error } = await db().from("encontros").update(m).eq("id", id);
    if (error) return erro(`Não consegui salvar: ${error.message}`, 500);
    await gravarTempos({ ...e, ...m }, c.tempos);
    return Response.json(await ver(id));
  }

  if (acao === "situacoes") {
    const { count } = await db().from("trabalhos").select("id", { count: "exact", head: true }).eq("encontro_id", id);
    if (count && e.status !== "rascunho") return erro("O encontro já tem trabalhos. Não dá para trocar as situações agora.");
    const { situacoes, avisos } = lerSituacoes(c.csv);
    if (!situacoes.length) return erro(avisos[0] || "Não encontrei situações no arquivo.");
    // Troca a lista inteira (com o teste, apaga também os trabalhos de teste).
    await db().from("sessoes_sala").delete().eq("encontro_id", id);
    await db().from("situacoes").delete().eq("encontro_id", id);
    const { error } = await db().from("situacoes").insert(situacoes.map((s) => ({ ...s, encontro_id: id })));
    if (error) return erro(`Não consegui gravar as situações: ${error.message}`, 500);
    return Response.json({ ...(await ver(id)), avisos });
  }

  if (acao === "situacao") {
    const m = {};
    if (c.status === "disponivel") m.status = "disponivel";
    if (c.prioridade !== undefined) m.prioridade = inteiro(c.prioridade, -1000, 100000, 100);
    if (!Object.keys(m).length) return erro("Nada para mudar.");
    await db().from("situacoes").update(m).eq("id", String(c.situacao_id || "")).eq("encontro_id", id);
    return Response.json(await ver(id));
  }

  if (acao === "pronto") {
    if (e.status !== "rascunho") return erro("Só um encontro em teste pode ser marcado como pronto.");
    // Apaga tudo o que foi feito na pré-visualização e deixa o encontro pronto para o dia.
    await db().from("sessoes_sala").delete().eq("encontro_id", id);
    await db().from("uso_ia_sala").delete().eq("encontro_id", id);
    await db().from("situacoes").update({ status: "disponivel" }).eq("encontro_id", id);
    await db().from("rodadas").update({ status: "nao_iniciada", aberta_em: null, termina_em: null, encerrada_em: null }).eq("encontro_id", id);
    await db().from("encontros").update({ status: "pronto" }).eq("id", id);
    return Response.json(await ver(id));
  }

  if (acao === "rascunho") {
    if (e.status !== "pronto") return erro("Só um encontro pronto, que ainda não começou, pode voltar para teste.");
    await db().from("encontros").update({ status: "rascunho" }).eq("id", id);
    return Response.json(await ver(id));
  }

  if (acao === "abrir") {
    await fecharVencidas(id);
    const { data: proximas } = await db().from("rodadas").select("*").eq("encontro_id", id).eq("status", "nao_iniciada").order("numero").limit(1);
    const prox = proximas?.[0];
    if (!prox) return erro("Não há rodada planejada para abrir. Aumente as rodadas planejadas.");
    const { count: disp } = await db().from("situacoes").select("id", { count: "exact", head: true }).eq("encontro_id", id).eq("status", "disponivel");
    if ((disp || 0) < e.grupos_previstos && !c.confirmar) return Response.json({ precisa_confirmar: `Há ${disp || 0} situações disponíveis para ${e.grupos_previstos} grupos previstos. Abrir mesmo assim?` });
    const agora = new Date();
    await db().from("rodadas").update({ status: "encerrada", encerrada_em: agora.toISOString() }).eq("encontro_id", id).eq("status", "aberta");
    await db().from("rodadas").update({ status: "aberta", aberta_em: agora.toISOString(), termina_em: new Date(agora.getTime() + prox.duracao_min * 60000).toISOString(), encerrada_em: null }).eq("id", prox.id);
    if (e.status === "pronto") await db().from("encontros").update({ status: "em_andamento" }).eq("id", id);
    return Response.json(await ver(id));
  }

  if (acao === "ajustar") {
    const minutos = c.minutos === -1 ? -1 : 1;
    const { data: r } = await db().from("rodadas").select("*").eq("encontro_id", id).eq("status", "aberta").maybeSingle();
    if (!r) return erro("Nenhuma rodada em andamento.");
    const novo = new Date(new Date(r.termina_em).getTime() + minutos * 60000);
    await db().from("rodadas").update({ termina_em: novo.toISOString() }).eq("id", r.id);
    return Response.json(await ver(id));
  }

  if (acao === "encerrar_rodada") {
    await db().from("rodadas").update({ status: "encerrada", encerrada_em: new Date().toISOString() }).eq("encontro_id", id).eq("status", "aberta");
    return Response.json(await ver(id));
  }

  if (acao === "encerrar_encontro") {
    await db().from("rodadas").update({ status: "encerrada", encerrada_em: new Date().toISOString() }).eq("encontro_id", id).eq("status", "aberta");
    await db().from("encontros").update({ status: "encerrado" }).eq("id", id);
    return Response.json(await ver(id));
  }

  if (acao === "reabrir_encontro") {
    await db().from("encontros").update({ status: "em_andamento" }).eq("id", id);
    return Response.json(await ver(id));
  }

  if (acao === "ia") {
    const { data } = await db().from("uso_ia_sala").select("funcao,rodada_numero,entrada,saida,criado_em,situacao_id").eq("encontro_id", id).order("criado_em", { ascending: false }).limit(300);
    return Response.json({ registros: data || [] });
  }

  if (acao === "apagar") {
    if (txt(c.confirmacao, 200).toLowerCase() !== e.nome.trim().toLowerCase()) return erro("Digite o nome do encontro exatamente como aparece, para confirmar.");
    await db().from("encontros").delete().eq("id", id);
    return Response.json({ encontros: await listar() });
  }

  return erro("Ação desconhecida.");
}

export const dynamic = "force-dynamic";
