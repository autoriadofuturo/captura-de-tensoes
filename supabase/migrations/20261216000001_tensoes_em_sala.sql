-- Módulo "Processamento de tensões em sala".
-- Diferente da escuta: aqui não há anonimato de respostas. O trabalho é feito em sala, em duplas ou trios,
-- e cada item tem destinatário e responsável escritos pelo grupo (texto livre). Por isso este módulo guarda
-- horários (cronômetro) e os nomes que o grupo escrever. Nenhuma tabela daqui se liga às respostas das escutas.
-- Acesso só pelo servidor do aplicativo (service_role), como no resto do banco.

create table if not exists encontros (
  id uuid primary key default gen_random_uuid(),
  cliente text not null,                       -- empresa (cada empresa tem seu espaço)
  nome text not null,                          -- nome oficial do encontro
  data date,
  link text not null unique,                   -- trecho aleatório do link do QR Code
  grupos_previstos int not null default 3 check (grupos_previstos between 1 and 20),
  reserva int not null default 3 check (reserva between 0 and 50),
  rodadas_planejadas int not null default 3 check (rodadas_planejadas between 1 and 20),
  status text not null default 'rascunho' check (status in ('rascunho','pronto','em_andamento','encerrado')),
  criado_em timestamptz not null default now()
);

create table if not exists situacoes (
  id uuid primary key default gen_random_uuid(),
  encontro_id uuid not null references encontros(id) on delete cascade,
  codigo text not null,
  titulo text not null,
  descricao text not null,
  origem text,
  prioridade int not null default 100,
  base_contexto text,                          -- só a IA lê; nunca vai para a tela do grupo
  status text not null default 'disponivel' check (status in ('disponivel','em_trabalho','trabalhada','aprofundamento')),
  unique (encontro_id, codigo)
);

create table if not exists rodadas (
  id uuid primary key default gen_random_uuid(),
  encontro_id uuid not null references encontros(id) on delete cascade,
  numero int not null check (numero >= 1),
  duracao_min int not null check (duracao_min between 1 and 180),
  status text not null default 'nao_iniciada' check (status in ('nao_iniciada','aberta','encerrada')),
  aberta_em timestamptz,
  termina_em timestamptz,
  encerrada_em timestamptz,
  unique (encontro_id, numero)
);

-- Sessão de trabalho: um dispositivo numa rodada. Sem nome nem número de grupo.
create table if not exists sessoes_sala (
  id uuid primary key default gen_random_uuid(),
  encontro_id uuid not null references encontros(id) on delete cascade,
  rodada_id uuid not null references rodadas(id) on delete cascade,
  hash_token text not null,
  extensao_usada boolean not null default false,
  extensao_ate timestamptz,
  teste boolean not null default false,        -- sessões da pré-visualização (apagadas ao marcar "pronto")
  criada_em timestamptz not null default now(),
  unique (rodada_id, hash_token)
);

-- Trabalho de uma situação. Se o grupo trocou de situação, a anterior fica com atual = false.
-- Os itens (pedidos e propostas) ficam numa lista dentro do trabalho.
create table if not exists trabalhos (
  id uuid primary key default gen_random_uuid(),
  encontro_id uuid not null references encontros(id) on delete cascade,
  sessao_id uuid not null references sessoes_sala(id) on delete cascade,
  situacao_id uuid not null references situacoes(id) on delete cascade,
  rodada_numero int not null,
  atual boolean not null default true,
  trocada boolean not null default false,
  etapa int not null default 1,
  entendeu boolean,
  pergunta_entendimento text,
  resposta_entendimento text,
  situacao_desejada text,
  itens jsonb not null default '[]'::jsonb,
  responsavel text,
  prazo_situacao date,
  status text not null default 'rascunho' check (status in ('rascunho','enviado')),
  enviado_em timestamptz,
  atualizado_em timestamptz not null default now()
);
create unique index if not exists trabalhos_um_atual on trabalhos (sessao_id) where atual;

-- Cada chamada à IA, visível só ao administrador.
create table if not exists uso_ia_sala (
  id uuid primary key default gen_random_uuid(),
  encontro_id uuid not null references encontros(id) on delete cascade,
  funcao text not null,
  situacao_id uuid references situacoes(id) on delete set null,
  rodada_numero int,
  entrada jsonb,
  saida jsonb,
  tokens_entrada int,
  tokens_saida int,
  criado_em timestamptz not null default now()
);

alter table encontros enable row level security;
alter table situacoes enable row level security;
alter table rodadas enable row level security;
alter table sessoes_sala enable row level security;
alter table trabalhos enable row level security;
alter table uso_ia_sala enable row level security;

-- Entrega atômica: duas sessões tocando ao mesmo tempo nunca recebem a mesma situação.
create or replace function receber_situacao(p_encontro uuid) returns uuid
language plpgsql set search_path = public as $$
declare v uuid;
begin
  select id into v from situacoes
   where encontro_id = p_encontro and status = 'disponivel'
   order by prioridade, codigo
   limit 1
   for update skip locked;
  if v is null then return null; end if;
  update situacoes set status = 'em_trabalho' where id = v;
  return v;
end $$;

revoke execute on function receber_situacao(uuid) from public, anon, authenticated;
grant execute on function receber_situacao(uuid) to service_role;
grant select, insert, update, delete on encontros, situacoes, rodadas, sessoes_sala, trabalhos, uso_ia_sala to service_role;
revoke all on encontros, situacoes, rodadas, sessoes_sala, trabalhos, uso_ia_sala from anon, authenticated;

notify pgrst, 'reload schema';
