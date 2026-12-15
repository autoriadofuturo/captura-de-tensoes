// Confirmação da contratante: ela vê o resumo da escuta, informa o número de pessoas por grupo e confirma.
// O link é assinado; não há senha. Só funciona enquanto a escuta está em teste.
import { db } from "@/lib/db";
import { linkDoPedido } from "@/lib/cripto";
import { modeloDe } from "@/lib/modelos";
import { avisarFacilitador } from "@/lib/email";
import { erro } from "@/lib/sessao";

const MINIMO_GRUPO = 5;

async function carregar(token) {
  const link = linkDoPedido(token);
  if (!link) return null;
  const { data: org } = await db().from("organizacoes").select("id,nome,link,prazo,estado,modelo,uso,acesso,contratante_nome").eq("link", link).maybeSingle();
  return org;
}

export async function POST(req) {
  const c = await req.json().catch(() => ({}));
  const org = await carregar(c.token);
  if (!org) return erro("Link de confirmação inválido.", 404);

  const { data: recortes } = await db().from("recortes").select("rotulo,pessoas").eq("organizacao_id", org.id).order("rotulo");
  const { data: grupos } = await db().from("grupos").select("area,pessoas").eq("organizacao_id", org.id).order("area");
  const atuais = (recortes || []).length
    ? recortes.map((r) => ({ rotulo: r.rotulo, pessoas: r.pessoas }))
    : (grupos || []).map((g) => ({ rotulo: g.area, pessoas: g.pessoas || "" }));
  const { data: doms } = await db().from("dominios").select("dominio").eq("organizacao_id", org.id);
  const modelo = modeloDe(org.modelo);
  const { data: rec } = await db().from("organizacoes").select("recado_contratante,encontro_nome,encontro_data").eq("id", org.id).maybeSingle();

  if (c.acao === "ver") {
    return Response.json({
      organizacao: org.nome, contratante: org.contratante_nome, modelo: modelo.nome, uso: org.uso || modelo.uso,
      prazo: org.prazo, acesso: org.acesso, dominios: (doms || []).map((d) => d.dominio), link: org.link,
      recado: rec?.recado_contratante || "", encontro_nome: rec?.encontro_nome || "", encontro_data: rec?.encontro_data || "", grupos: atuais, confirmado: (recortes || []).length > 0, editavel: org.estado === "rascunho",
    });
  }

  if (c.acao === "confirmar") {
    if (org.estado !== "rascunho") return erro("Esta escuta já foi validada. Para mudar algo, fale com quem enviou o link.");
    const novos = (Array.isArray(c.grupos) ? c.grupos : []).map((g) => ({ rotulo: String(g.rotulo || "").trim().slice(0, 80), pessoas: Number(g.pessoas) }))
      .filter((g) => g.rotulo || g.pessoas);
    if (!novos.length) return erro("Informe pelo menos um grupo.");
    if (novos.some((g) => !g.rotulo)) return erro("Todo grupo precisa de um nome.");
    if (novos.some((g) => !Number.isInteger(g.pessoas) || g.pessoas < 1)) return erro("Informe o número de pessoas de cada grupo.");
    const pequenos = novos.filter((g) => g.pessoas < MINIMO_GRUPO);
    if (pequenos.length) return erro(`Para proteger o anonimato, cada grupo precisa de pelo menos ${MINIMO_GRUPO} pessoas. Junte com outro grupo: ${pequenos.map((g) => g.rotulo).join(", ")}.`);
    if (new Set(novos.map((g) => g.rotulo.toLowerCase())).size !== novos.length) return erro("Há dois grupos com o mesmo nome.");

    await db().from("recortes").delete().eq("organizacao_id", org.id);
    const { error } = await db().from("recortes").insert(novos.map((g) => ({ organizacao_id: org.id, nivel: g.rotulo, rotulo: g.rotulo, pessoas: g.pessoas })));
    if (error) return erro("Não consegui salvar agora. Tente de novo.", 500);
    await db().from("grupos").delete().eq("organizacao_id", org.id);

    const total = novos.reduce((t, g) => t + g.pessoas, 0);
    await avisarFacilitador(
      `Contratante confirmou a escuta da ${org.nome}`,
      `A contratante confirmou a escuta da ${org.nome}.\n\nGrupos:\n${novos.map((g) => `- ${g.rotulo}: ${g.pessoas} pessoas`).join("\n")}\nTotal: ${total} pessoas.` +
        (String(c.observacao || "").trim() ? `\n\nObservação da contratante:\n${String(c.observacao).trim().slice(0, 2000)}` : "") +
        `\n\nRevise em Escutas, simule e valide quando estiver tudo certo.`
    );
    return Response.json({ ok: true });
  }
  return erro("Ação inválida.");
}
