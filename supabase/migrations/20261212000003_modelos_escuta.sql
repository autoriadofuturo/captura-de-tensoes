-- Cada organização usa um modelo de escuta e pode ter um parágrafo de contexto do que foi vivido.
alter table public.organizacoes add column if not exists modelo text not null default 'escuta_previa'
  check (modelo in ('escuta_previa', 'debriefing'));
alter table public.organizacoes add column if not exists contexto text;
