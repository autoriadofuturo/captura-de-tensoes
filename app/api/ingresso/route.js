// Passo 1: a pessoa informa o e-mail e recebe um ingresso de uso único.
// O e-mail nunca é gravado. Só a impressão digital vai para a lista 1.
import { db, hoje } from "@/lib/db";
import { normalizarEmail, impressaoDigital, resumo, novoCodigo } from "@/lib/cripto";
import { enviarCodigo, modoTeste } from "@/lib/email";
import { organizacaoPorLink, erro } from "@/lib/sessao";

export async function POST(req) {
  const { link, email } = await req.json().catch(() => ({}));
  const org = await organizacaoPorLink(link);
  if (!org || !["aberta", "rascunho"].includes(org.estado)) return erro("Esta escuta não está aberta.", 404);
  if (org.prazo < hoje()) return erro("O prazo desta escuta terminou.");
  if (org.acesso === "direto") return erro("Esta escuta não pede código. Recarregue a página.");

  const n = normalizarEmail(email);
  if (!n) return erro("Confira o e-mail digitado.");

  const impressao = impressaoDigital(org.id, n.email);
  const { data: doms } = await db().from("dominios").select("dominio").eq("organizacao_id", org.id);
  const dominioOk = (doms || []).some((d) => d.dominio === n.dominio);
  if (!dominioOk) {
    const { data: lista } = await db()
      .from("emails_permitidos").select("impressao").eq("organizacao_id", org.id).eq("impressao", impressao).maybeSingle();
    if (!lista) return erro("Use o seu e-mail de trabalho da organização.");
  }

  const { data: ja } = await db()
    .from("ingressos_emitidos").select("quantidade").eq("organizacao_id", org.id).eq("impressao", impressao).maybeSingle();
  if (ja && ja.quantidade >= 2) return erro("Este e-mail já recebeu os dois códigos possíveis.");
  if (ja) {
    await db().from("ingressos_emitidos").update({ quantidade: 2 }).eq("organizacao_id", org.id).eq("impressao", impressao);
  } else {
    const { error } = await db().from("ingressos_emitidos").insert({ organizacao_id: org.id, impressao });
    if (error) return erro("Não foi possível gerar o código. Tente de novo.", 500);
  }

  const codigo = novoCodigo();
  const valido = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10);
  await db().from("ingressos_pendentes").insert({
    hash_codigo: resumo(codigo),
    organizacao_id: org.id,
    valido_ate: valido < org.prazo ? valido : org.prazo,
  });

  try {
    var enviado = await enviarCodigo(email.trim(), codigo, org.nome);
  } catch {
    // O envio falhou: desfaz o ingresso, para a pessoa não perder uma das duas chances.
    await db().from("ingressos_pendentes").delete().eq("hash_codigo", resumo(codigo));
    if (ja) await db().from("ingressos_emitidos").update({ quantidade: ja.quantidade }).eq("organizacao_id", org.id).eq("impressao", impressao);
    else await db().from("ingressos_emitidos").delete().eq("organizacao_id", org.id).eq("impressao", impressao);
    return erro("Não conseguimos enviar o e-mail agora. Tente de novo em alguns minutos.", 502);
  }
  return Response.json({ ok: true, recomeco: Boolean(ja), ...(modoTeste() ? { codigo_teste: codigo, email_enviado: enviado } : {}) });
}
