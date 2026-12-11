-- Função criada pelo Supabase ao ligar o RLS automático; não deve ser chamada pelo público.
revoke execute on function public.rls_auto_enable() from anon, authenticated, public;
