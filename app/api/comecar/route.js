// Acesso direto: a escuta foi configurada para entrar só com o link, sem e-mail e sem código.
// Cria uma sessão nova com chave de retomada guardada no aparelho (cookie). Nada sobre a pessoa é gravado.
import { db, hoje } from "@/lib/db";
import { novaChave, resumo } from "@/lib/cripto";
import { organizacaoPorLink, gravarCookie, chaveDoPedido, buscarSessao, erro } from "@/lib/sessao";

export async function POST(req) {
  const { link } = await req.json().catch(() => ({}));
  const org = await organizacaoPorLink(link);
  if (!org || org.estado !== "aberta") return erro("Esta escuta não está aberta.", 404);
  if (org.acesso !== "direto") return erro("Esta escuta pede código de entrada.", 403);
  if (org.prazo < hoje()) return erro("O prazo desta escuta terminou.");

  // Se este aparelho já tem uma conversa nesta escuta, continua nela.
  const atual = await buscarSessao(await chaveDoPedido({}));
  if (atual && atual.organizacao_id === org.id) return Response.json({ ok: true });

  const chave = novaChave();
  const { error } = await db().from("sessoes").insert({ organizacao_id: org.id, hash_chave: resumo(chave) });
  if (error) return erro("Não foi possível começar. Tente de novo.", 500);
  await gravarCookie(chave);
  return Response.json({ ok: true });
}
