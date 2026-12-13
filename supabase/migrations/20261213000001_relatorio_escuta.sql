-- O que o relatório precisa mostrar primeiro (abertura) e por último (fechamento), definido no setup de cada escuta.
alter table public.organizacoes add column if not exists relatorio_abertura text;
alter table public.organizacoes add column if not exists relatorio_fechamento text;
