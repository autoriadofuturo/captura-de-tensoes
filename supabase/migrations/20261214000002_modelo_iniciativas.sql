alter table organizacoes drop constraint organizacoes_modelo_check;
alter table organizacoes add constraint organizacoes_modelo_check check (modelo in ('escuta_previa','debriefing','iniciativas'));
