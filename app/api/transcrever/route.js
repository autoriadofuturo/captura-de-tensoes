// Transforma a fala em texto. O áudio fica só na memória durante a chamada e não é guardado.
import OpenAI, { toFile } from "openai";
import { db } from "@/lib/db";
import { chaveDoPedido, buscarSessao, erro } from "@/lib/sessao";

export const maxDuration = 60;
const LIMITE_BYTES = 5 * 1024 * 1024; // cerca de 3 minutos de fala
const LIMITE_SESSAO = Number(process.env.LIMITE_AUDIO_SESSAO_SEGUNDOS) || 30 * 60; // teto de fala por pessoa

let cliente;
function oa() {
  if (!cliente) cliente = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  return cliente;
}

export async function POST(req) {
  const sessao = await buscarSessao(await chaveDoPedido(null));
  if (!sessao || sessao.estado === "concluida") return erro("Sessão não encontrada.", 401);

  const form = await req.formData().catch(() => null);
  const audio = form?.get("audio");
  const segundos = Math.min(Math.max(Math.round(Number(form?.get("segundos")) || 0), 1), 180);
  if (!audio || typeof audio === "string") return erro("Áudio não recebido.");
  if (audio.size > LIMITE_BYTES) return erro("Fala muito longa. Grave em partes de até 3 minutos.");

  const { data: cabe } = await db().rpc("reservar_audio", { p_sessao_id: sessao.id, p_segundos: segundos, p_limite: LIMITE_SESSAO });
  if (!cabe) return erro("Você já usou todo o tempo de fala desta conversa. Continue escrevendo, por favor.", 429);

  try {
    const nome = (audio.type || "").includes("mp4") ? "fala.mp4" : "fala.webm";
    const arquivo = await toFile(Buffer.from(await audio.arrayBuffer()), nome, { type: audio.type || "audio/webm" });
    const t = await oa().audio.transcriptions.create({
      file: arquivo,
      model: process.env.OPENAI_MODELO_TRANSCRICAO || "gpt-4o-mini-transcribe",
      language: "pt",
    });
    await db().rpc("somar_audio", { p_organizacao_id: sessao.organizacao_id, p_segundos: segundos });
    return Response.json({ texto: (t.text || "").trim() });
  } catch {
    return erro("Não consegui entender o áudio agora. Tente de novo ou escreva.", 502);
  }
}
