// Funções de cifra. Nada aqui guarda e-mail, código ou chave em texto legível.
import crypto from "node:crypto";

function segredo() {
  const s = process.env.SEGREDO_IMPRESSAO;
  if (!s || s.length < 32) throw new Error("SEGREDO_IMPRESSAO ausente ou curto");
  return s;
}

// Normaliza o e-mail antes da impressão digital: minúsculas, sem +etiqueta, sem pontos no nome.
export function normalizarEmail(email) {
  const e = String(email || "").trim().toLowerCase();
  const m = e.match(/^([^@\s]+)@([^@\s]+\.[^@\s]+)$/);
  if (!m) return null;
  const usuario = m[1].split("+")[0].replace(/\./g, "");
  if (!usuario) return null;
  return { email: `${usuario}@${m[2]}`, dominio: m[2] };
}

// Impressão digital do e-mail: HMAC com chave secreta. Não se recupera o e-mail a partir dela.
export function impressaoDigital(organizacaoId, emailNormalizado) {
  return crypto.createHmac("sha256", segredo()).update(`${organizacaoId}:${emailNormalizado}`).digest("hex");
}

// Resumo (hash) de um código ou chave, para guardar no banco sem o valor original.
export function resumo(valor) {
  const limpo = String(valor || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  return crypto.createHmac("sha256", segredo()).update(`resumo:${limpo}`).digest("hex");
}

const LETRAS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // sem letras e números que se confundem

export function novoCodigo() {
  const bytes = crypto.randomBytes(8);
  let c = "";
  for (let i = 0; i < 8; i++) c += LETRAS[bytes[i] % LETRAS.length];
  return `${c.slice(0, 4)}-${c.slice(4)}`;
}

const PALAVRAS = [
  "LUA","PEDRA","RIO","SOL","MAR","VENTO","FLOR","CASA","PONTE","TRILHA","NUVEM","FOLHA",
  "ILHA","SERRA","CAMPO","LAGO","AREIA","CHUVA","FOGO","TERRA","BARCO","VELA","PORTO","FAROL",
  "ONDA","RAIZ","GALHO","FRUTA","MEL","SAL","PAO","CAFE","LIVRO","PAPEL","LINHA","PONTO",
  "MAPA","NORTE","SUL","LESTE","OESTE","OURO","PRATA","COBRE","FERRO","VIDRO","TINTA","COR",
  "SOM","VOZ","PASSO","RITMO","RODA","TREM","CAMINHO","JANELA","PORTA","MESA","BANCO","TELHA",
  "CERRADO","PRAIA","MATA","DUNA"
];

// Chave de retomada: três palavras e dois números, fácil de anotar.
export function novaChave() {
  const b = crypto.randomBytes(5);
  const p = [0, 1, 2].map((i) => PALAVRAS[b[i] % PALAVRAS.length]);
  const n = String((b[3] * 256 + b[4]) % 100).padStart(2, "0");
  return `${p.join("-")}-${n}`;
}
