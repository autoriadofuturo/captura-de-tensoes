-- Tipo de acesso por escuta: 'codigo' (e-mail + código de uso único) ou 'direto' (só o link).
alter table organizacoes add column if not exists acesso text not null default 'codigo' check (acesso in ('codigo','direto'));
