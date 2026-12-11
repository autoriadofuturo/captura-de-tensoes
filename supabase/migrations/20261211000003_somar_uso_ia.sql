-- Soma o uso de IA por organização e dia. Chamada só pelo servidor.
create or replace function public.somar_uso_ia(p_organizacao_id uuid, p_entrada bigint, p_saida bigint)
returns void language sql set search_path = public as $$
  insert into uso_ia (organizacao_id, dia, chamadas, tokens_entrada, tokens_saida)
  values (p_organizacao_id, (now() at time zone 'America/Sao_Paulo')::date, 1, p_entrada, p_saida)
  on conflict (organizacao_id, dia) do update
    set chamadas = uso_ia.chamadas + 1,
        tokens_entrada = uso_ia.tokens_entrada + excluded.tokens_entrada,
        tokens_saida = uso_ia.tokens_saida + excluded.tokens_saida;
$$;
revoke execute on function public.somar_uso_ia(uuid, bigint, bigint) from anon, authenticated, public;
grant execute on function public.somar_uso_ia(uuid, bigint, bigint) to service_role;
