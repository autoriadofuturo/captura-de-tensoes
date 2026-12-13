import { entrarAdmin, adminLogado, sairAdmin, segundoFatorAtivo } from "@/lib/admin";
import { erro } from "@/lib/sessao";

// GET: já está dentro? e o segundo fator está ativo?
export async function GET() {
  return Response.json({ logado: await adminLogado(), segundo_fator: segundoFatorAtivo() });
}

// POST { senha, codigo } para entrar; POST { sair: true } para sair.
export async function POST(req) {
  const c = await req.json().catch(() => ({}));
  if (c.sair) { await sairAdmin(); return Response.json({ ok: true }); }
  if (!(await entrarAdmin(c.senha, c.codigo))) return erro("Senha ou código incorreto.", 401);
  return Response.json({ ok: true });
}
