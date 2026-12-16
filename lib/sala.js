// Regras do módulo "Processamento de tensões em sala": tempos, cronômetro, leitura do arquivo de situações.
// Funções puras (sem banco), para poderem ser testadas.

export const JANELA_S = 30;     // depois do zero, o grupo tem 30 s para pedir mais tempo
export const EXTRA_S = 60;      // o pedido dá mais 1 minuto, uma vez por rodada
export const FOLGA_S = 15;      // tolerância para a última gravação chegar ao servidor
export const MAX_ITENS = 5;

const ms = (d) => (d ? new Date(d).getTime() : null);

// Fim do tempo para uma sessão: o da rodada, ou o da extensão, se foi pedida.
export function fimDaSessao(rodada, sessao) {
  const ext = ms(sessao?.extensao_ate);
  const fim = ms(rodada?.termina_em);
  if (ext && fim) return Math.max(ext, fim);
  return ext || fim;
}

// A rodada está de fato aberta? (status aberta e ainda dentro do tempo máximo possível)
export function rodadaViva(rodada, agora = Date.now()) {
  if (!rodada || rodada.status !== "aberta") return false;
  return agora <= ms(rodada.termina_em) + (JANELA_S + EXTRA_S + FOLGA_S) * 1000;
}

// Fase da sessão no cronômetro.
//  "correndo": antes do zero; "janela": zero, pode pedir mais tempo; "extra": usando o minuto extra;
//  "encerrada": acabou (grava o que tem e não aceita mais edição).
export function faseDaSessao(rodada, sessao, agora = Date.now()) {
  if (!rodada || rodada.status !== "aberta") return "encerrada";
  const fimRodada = ms(rodada.termina_em);
  const ext = ms(sessao?.extensao_ate);
  if (agora < fimRodada) return "correndo";
  if (ext && agora < ext) return "extra";
  if (!sessao?.extensao_usada && agora < fimRodada + JANELA_S * 1000) return "janela";
  return "encerrada";
}

// O servidor aceita gravações até um pouco depois do fim, para a última gravação automática chegar.
export function aceitaGravacao(rodada, sessao, agora = Date.now()) {
  if (!rodada || rodada.status !== "aberta") return false;
  const fimRodada = ms(rodada.termina_em);
  const ext = ms(sessao?.extensao_ate);
  const limite = ext ? Math.max(ext, fimRodada) : fimRodada + JANELA_S * 1000;
  return agora <= limite + FOLGA_S * 1000;
}

export function podePedirExtensao(rodada, sessao, agora = Date.now()) {
  return faseDaSessao(rodada, sessao, agora) === "janela";
}

// rodadas possíveis = parte inteira de (situações − reserva) ÷ grupos previstos
export function rodadasPossiveis(situacoes, reserva, grupos) {
  const g = Math.max(1, Number(grupos) || 1);
  return Math.max(0, Math.floor((Number(situacoes) - Number(reserva || 0)) / g));
}

// Ajusta a tabela de tempos ao número de rodadas planejadas.
// Rodadas novas herdam o tempo da última configurada. Rodadas já iniciadas não mudam.
export function tabelaDeTempos(existentes, planejadas, padrao = 20) {
  const lista = [...existentes].sort((a, b) => a.numero - b.numero);
  const out = [];
  let ultimo = padrao;
  for (let n = 1; n <= planejadas; n++) {
    const r = lista.find((x) => x.numero === n);
    if (r) { out.push(r); ultimo = r.duracao_min; } else out.push({ numero: n, duracao_min: ultimo, status: "nao_iniciada" });
  }
  // Rodadas além das planejadas só ficam se já foram usadas.
  for (const r of lista) if (r.numero > planejadas && r.status !== "nao_iniciada") out.push(r);
  return out;
}

// Leitor de CSV com ponto e vírgula (ou vírgula), aspas e quebras de linha dentro do texto (padrão do Excel).
export function lerCsv(texto) {
  const t = String(texto || "").replace(/^﻿/, "");
  const primeira = t.split(/\r?\n/)[0] || "";
  const sep = (primeira.match(/;/g) || []).length >= (primeira.match(/,/g) || []).length ? ";" : ",";
  const linhas = [];
  let campo = "", linha = [], aspas = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (aspas) {
      if (c === '"') {
        if (t[i + 1] === '"') { campo += '"'; i++; } else aspas = false;
      } else campo += c;
    } else if (c === '"') aspas = true;
    else if (c === sep) { linha.push(campo); campo = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && t[i + 1] === "\n") i++;
      linha.push(campo); linhas.push(linha); linha = []; campo = "";
    } else campo += c;
  }
  if (campo !== "" || linha.length) { linha.push(campo); linhas.push(linha); }
  return linhas.filter((l) => l.some((x) => String(x).trim() !== ""));
}

const CABECALHOS = {
  codigo: ["codigo", "código", "cod"],
  titulo: ["titulo", "título"],
  descricao: ["descricao", "descrição", "situacao", "situação", "texto"],
  origem: ["origem", "grupo", "nivel", "nível"],
  prioridade: ["prioridade", "ordem"],
  base_contexto: ["base de contexto", "base_de_contexto", "base_contexto", "contexto", "base"],
};
const norm = (s) => String(s || "").trim().toLowerCase();

// Arquivo de situações: uma linha por situação.
// Colunas (com ou sem cabeçalho): código; título; descrição; origem; prioridade; base de contexto.
export function lerSituacoes(texto) {
  const linhas = lerCsv(texto);
  if (!linhas.length) return { situacoes: [], avisos: ["O arquivo está vazio."] };
  let ordem = ["codigo", "titulo", "descricao", "origem", "prioridade", "base_contexto"];
  let dados = linhas;
  const cab = linhas[0].map(norm);
  if (cab.some((c) => Object.values(CABECALHOS).some((l) => l.includes(c)))) {
    ordem = cab.map((c) => Object.keys(CABECALHOS).find((k) => CABECALHOS[k].includes(c)) || null);
    dados = linhas.slice(1);
  }
  const avisos = [];
  const situacoes = [];
  const usados = new Set();
  dados.forEach((l, i) => {
    const s = {};
    ordem.forEach((k, j) => { if (k) s[k] = String(l[j] ?? "").trim(); });
    const n = i + 1;
    if (!s.titulo && !s.descricao) { avisos.push(`Linha ${n}: sem título nem descrição, ignorada.`); return; }
    if (!s.descricao) { s.descricao = s.titulo; }
    if (!s.titulo) s.titulo = s.descricao.slice(0, 80);
    if (s.titulo.length > 80) avisos.push(`Linha ${n}: título com mais de 80 caracteres.`);
    let cod = (s.codigo || `S${String(n).padStart(2, "0")}`).toUpperCase();
    if (usados.has(cod)) { avisos.push(`Linha ${n}: código ${cod} repetido; troquei por S${String(n).padStart(2, "0")}-${n}.`); cod = `S${String(n).padStart(2, "0")}-${n}`; }
    usados.add(cod);
    const p = parseInt(s.prioridade, 10);
    situacoes.push({
      codigo: cod.slice(0, 20),
      titulo: s.titulo.slice(0, 120),
      descricao: s.descricao.slice(0, 3000),
      origem: (s.origem || "").slice(0, 40) || null,
      prioridade: Number.isFinite(p) ? p : n,
      base_contexto: (s.base_contexto || "").slice(0, 20000) || null,
    });
  });
  return { situacoes, avisos };
}

// Destinatários escritos pelo grupo: texto livre, separado por vírgula, "e" ou ponto e vírgula.
export function separarNomes(texto) {
  return String(texto || "")
    .split(/[,;\n]| e (?=[A-ZÁÉÍÓÚÂÊÔÃÕÇ0-9])/)
    .map((x) => x.trim())
    .filter(Boolean);
}

// Limpa o que o grupo manda para um item. Os campos da IA nunca vêm do aparelho.
export function limparItem(i) {
  const tipo = ["pedido", "proposta"].includes(i?.tipo) ? i.tipo : null;
  const data = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(String(d || "")) ? d : null);
  const dests = Array.isArray(i?.destinatarios) ? i.destinatarios : [];
  return {
    id: String(i?.id || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40),
    texto_final: String(i?.texto_final ?? i?.texto ?? "").slice(0, 2000),
    tipo,
    destinatarios: dests.slice(0, 20).map((d) => ({
      nome: String(d?.nome || "").trim().slice(0, 120),
      papel: ["consentir", "alinhar"].includes(d?.papel) ? d.papel : null,
    })).filter((d) => d.nome),
    condicao: String(i?.condicao || "").slice(0, 1000),
    prazo: data(i?.prazo),
  };
}

// Junta o que veio do aparelho com o que só o servidor grava (texto original e devolução da IA).
export function juntarItens(servidor, aparelho) {
  const antigos = Object.fromEntries((servidor || []).map((x) => [x.id, x]));
  return (aparelho || []).slice(0, MAX_ITENS).map(limparItem).filter((x) => x.id).map((x) => {
    const a = antigos[x.id] || {};
    return {
      ...x,
      texto_original: a.texto_original ?? null,
      devolucao_ia: a.devolucao_ia ?? null,
      pergunta_ia: a.pergunta_ia ?? null,
      classificacao_ia: a.classificacao_ia ?? null,
      status_resposta: a.status_resposta || "aguardando resposta",
    };
  });
}
