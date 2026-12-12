-- Soma os segundos de áudio transcritos por organização e dia (medição de custo).
create or replace function public.somar_audio(p_organizacao_id uuid, p_segundos int)
returns void language sql set search_path = public as $$
  insert into uso_ia (organizacao_id, dia, segundos_audio)
  values (p_organizacao_id, (now() at time zone 'America/Sao_Paulo')::date, p_segundos)
  on conflict (organizacao_id, dia) do update set segundos_audio = uso_ia.segundos_audio + excluded.segundos_audio;
$$;
revoke execute on function public.somar_audio(uuid, int) from anon, authenticated, public;
grant execute on function public.somar_audio(uuid, int) to service_role;
