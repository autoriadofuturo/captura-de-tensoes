// Passo 2: a pessoa digita o código. Ele é queimado e trocado por uma chave de retomada nova.
import { db } from "@/lib/db";
import { resumo, novaChave } from "@/lib/cripto";
import { organizacaoPorLink, gravarCookie, erro } from "@/lib/sessao";
import { hoje } from "@/lib/db";

export async function POST(req) {
  const { link, codigo } = await req.json().catch(() => ({}));
  const org = await organizacaoPorLink(link);
  if (!org || !["aberta", "rascunho"].includes(org.estado)) return erro("Esta escuta não está aberta.", 404);

  const { data: pend } = await db()
    .from("ingressos_pendentes").delete()
    .eq("hash_codigo", resumo(codigo)).eq("organizacao_id", org.id).gte("valido_ate", hoje())
    .select("hash_codigo");
  if (!pend || pend.length === 0) return erro("Código inválido ou já usado.");

  const chave = novaChave();
  const { error } = await db().from("sessoes").insert({ organizacao_id: org.id, hash_chave: resumo(chave) });
  if (error) return erro("Não foi possível começar. Tente de novo.", 500);
  await gravarCookie(chave);
  return Response.json({ chave });
}
