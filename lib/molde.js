// Molde de slides da Autoria do Futuro (adaptado da skill de apresentações). Gera HTML de 1920 × 1080.
const C = { noite: "#0B1A2B", noite2: "#152333", ouro: "#D3B781", champ: "#E9D8B4", txtEsc: "#CBD5DF", papel: "#FCFCFB", texto: "#3A4552", cinza: "#53616D", linha: "#D9DFE3", cartao: "#FFFFFF" };
const SERIF = "var(--serif), 'Libre Caslon Text', Georgia, serif";
const SANS = "var(--sans), Inter, Arial, sans-serif";
const SOMBRA = "box-shadow:0px 1px 4px rgba(11,26,43,0.12)";
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const n2 = (i) => String(i + 1).padStart(2, "0");
const escuro = (d) => d.fundo === "escuro";

function sec(d, inner, gap = 48, pad = "96px 128px") {
  const e = escuro(d);
  return `<section style="width:1920px;height:1080px;box-sizing:border-box;overflow:hidden;background:${e ? C.noite : C.papel};color:${e ? C.txtEsc : C.texto};font-family:${SANS};padding:${pad};display:flex;flex-direction:column;gap:${gap}px">${inner}</section>`;
}
function cab(d) {
  const e = escuro(d);
  return `<div style="display:flex;flex-direction:column;gap:20px">
<p style="margin:0;font-size:24px;font-weight:600;letter-spacing:4px;text-transform:uppercase;color:${e ? C.ouro : C.cinza}">${esc(d.eyebrow)}</p>
<h2 style="margin:0;font-family:${SERIF};font-size:56px;font-weight:700;line-height:1.25;color:${e ? C.papel : C.noite}">${esc(d.titulo)}</h2></div>`;
}
const marca = (cor) => `<p style="margin:0;font-family:${SERIF};font-size:30px;letter-spacing:4px;color:${cor}"><b>AUTORIA</b> do <i>Futuro</i></p>`;
const cartaoBg = (e) => `background:${e ? C.noite2 : C.cartao};border-top:3px solid ${C.ouro};border-radius:12px${e ? "" : ";" + SOMBRA}`;

export const MOLDE = {
  capa(d) {
    const e = escuro(d);
    return `<section style="width:1920px;height:1080px;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;padding:120px 160px 96px;background:${e ? C.noite : C.papel};font-family:${SANS}">
${marca(e ? C.papel : C.noite)}
<div style="display:flex;flex-direction:column;gap:32px">
<p style="margin:0;font-size:24px;font-weight:600;letter-spacing:4px;text-transform:uppercase;color:${e ? C.ouro : C.cinza}">${esc(d.eyebrow)}</p>
<h1 style="margin:0;font-family:${SERIF};font-size:96px;font-weight:700;line-height:1.15;color:${e ? C.papel : C.noite}">${(d.titulo || []).map(esc).join("<br>")}</h1>
<p style="margin:0;font-family:${SERIF};font-size:40px;font-style:italic;line-height:1.3;color:${e ? C.champ : C.cinza}">${esc(d.subtitulo)}</p></div>
<div style="display:flex;flex-direction:row;align-items:end;justify-content:space-between;padding:28px 0 0;border-top:1px solid ${e ? C.cinza : C.linha}">
<div style="display:flex;flex-direction:column;gap:6px">
<p style="margin:0;font-size:24px;font-weight:600;letter-spacing:2px;text-transform:uppercase;color:${e ? C.ouro : C.cinza}">Consultor responsável</p>
<p style="margin:0;font-size:30px;font-weight:600;color:${e ? C.papel : C.noite}">${esc(d.responsavel)}</p></div>
<p style="margin:0;font-size:24px;color:${e ? C.txtEsc : C.cinza}">${esc(d.data)}</p></div></section>`;
  },
  cartoes(d) {
    const e = escuro(d);
    const cartoes = (d.cartoes || []).slice(0, 3);
    const cards = cartoes.map((c, i) => `<div style="display:flex;flex-direction:column;gap:24px;${cartaoBg(e)};padding:52px 48px">
<p style="margin:0;font-family:${SERIF};font-size:64px;font-weight:700;line-height:1;color:${C.ouro}">${n2(i)}</p>
<h3 style="margin:0;font-family:${SERIF};font-size:34px;font-weight:700;line-height:1.3;min-height:89px;color:${e ? C.papel : C.noite}">${esc(c.titulo)}</h3>
<p style="margin:0;font-size:34px;line-height:1.5;color:${e ? C.txtEsc : C.texto}">${esc(c.texto)}</p></div>`).join("");
    return sec(d, `${cab(d)}<div style="flex:1;display:grid;grid-template-columns:${Array(Math.max(cartoes.length, 1)).fill("1fr").join(" ")};gap:32px;align-items:stretch">${cards}</div>`, 48);
  },
  afirmacao(d) {
    const e = escuro(d);
    return sec(d, `<p style="margin:0;font-size:24px;font-weight:600;letter-spacing:4px;text-transform:uppercase;color:${e ? C.ouro : C.cinza}">${esc(d.eyebrow)}</p>
<div style="flex:1"></div>
<h2 style="margin:0;font-family:${SERIF};font-size:72px;font-weight:700;line-height:1.2;color:${e ? C.papel : C.noite}">${esc(d.frase || d.titulo)}</h2>
<div style="width:120px;height:3px;background:${C.ouro}"></div><div style="flex:1"></div>`, 40, "128px 160px");
  },
  fechamento(d) {
    return `<section style="width:1920px;height:1080px;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;padding:120px 160px 96px;background:${C.noite};font-family:${SANS}">
<p style="margin:0;font-size:24px;font-weight:600;letter-spacing:4px;text-transform:uppercase;color:${C.ouro}">${esc(d.eyebrow)}</p>
<div style="display:flex;flex-direction:column;gap:40px">
<p style="margin:0;font-family:${SERIF};font-size:88px;font-weight:700;line-height:1.15;color:${C.papel}">${esc(d.nome)}</p>
<div style="display:flex;flex-direction:column;gap:12px">${(d.contatos || []).map((t) => `<p style="margin:0;font-size:36px;line-height:1.3;color:${C.txtEsc}">${esc(t)}</p>`).join("")}</div></div>
<div style="display:flex;flex-direction:row;justify-content:space-between;align-items:end;padding:28px 0 0;border-top:1px solid ${C.cinza}">
${marca(C.papel)}<p style="margin:0;font-family:${SERIF};font-size:26px;font-style:italic;color:${C.champ}">O futuro não se espera. O futuro se escreve.</p></div></section>`;
  },
};

export function montarDeck({ organizacao, deck }) {
  const data = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "America/Sao_Paulo" }).format(new Date());
  const lista = [
    { modelo: "capa", fundo: "escuro", eyebrow: "Escuta · síntese", titulo: deck.titulo_capa, subtitulo: deck.subtitulo_capa || organizacao, responsavel: "Tércio Barelli", data: data.charAt(0).toUpperCase() + data.slice(1) },
    ...deck.slides,
    { modelo: "fechamento", eyebrow: deck.subtitulo_capa || organizacao, nome: "Tércio Barelli", contatos: ["contato@autoriadofuturo.com.br"] },
  ];
  return lista.map((s) => (MOLDE[s.modelo] || MOLDE.cartoes)(s));
}
