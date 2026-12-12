-- Teto de fala por pessoa: soma os segundos de áudio de cada sessão e recusa acima do limite.
alter table public.sessoes add column if not exists segundos_audio int not null default 0;

create or replace function public.reservar_audio(p_sessao_id uuid, p_segundos int, p_limite int)
returns boolean language plpgsql set search_path = public as $$
declare ok boolean;
begin
  update sessoes set segundos_audio = segundos_audio + p_segundos
   where id = p_sessao_id and segundos_audio + p_segundos <= p_limite
  returning true into ok;
  return coalesce(ok, false);
end $$;
revoke execute on function public.reservar_audio(uuid, int, int) from anon, authenticated, public;
grant execute on function public.reservar_audio(uuid, int, int) to service_role;
