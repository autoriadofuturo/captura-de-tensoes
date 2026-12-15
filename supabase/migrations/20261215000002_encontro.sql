-- Nome e data do encontro que a escuta prepara (mostrados à contratante).
alter table organizacoes add column if not exists encontro_nome text;
alter table organizacoes add column if not exists encontro_data date;
