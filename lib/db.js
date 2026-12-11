// Acesso ao banco só pelo servidor, com a chave secreta. O navegador nunca fala direto com o banco.
import { createClient } from "@supabase/supabase-js";

let cliente;
export function db() {
  if (!cliente) {
    cliente = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return cliente;
}

export function hoje() {
  // Data no fuso de Brasília, só o dia.
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
}
