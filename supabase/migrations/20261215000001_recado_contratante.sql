-- Recado do facilitador para a contratante, mostrado na página de confirmação.
alter table organizacoes add column if not exists recado_contratante text;
