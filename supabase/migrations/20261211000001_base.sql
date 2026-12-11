-- Base do produto de captura de tensões.
-- Regras de anonimato:
--  * Nenhuma tabela guarda e-mail.
--  * A lista 1 (ingressos_emitidos) e a lista 2 (sessoes) não têm nenhum campo em comum além da organização.
--  * Nenhum horário: só datas (dia), e só onde é indispensável.
--  * Nenhum número sequencial: ids são uuid aleatórios.
--  * Acesso só pelo servidor do aplicativo (chave de serviço). O público não lê nem grava nada direto.

create extension if not exists pgcrypto;

create table organizacoes (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  link text not null unique,            -- trecho aleatório do link único da organização
  prazo date not null,                  -- último dia para responder
  contratante_nome text,
  contratante_email text,               -- e-mail da contratante (não é respondente)
  estado text not null default 'rascunho' check (estado in ('rascunho','aberta','fechada','apagada'))
);

create table dominios (
  organizacao_id uuid not null references organizacoes(id) on delete cascade,
  dominio text not null,
  primary key (organizacao_id, dominio)
);

-- Estrutura informada no setup (antes da junção de grupos pequenos).
create table grupos (
  id uuid primary key default gen_random_uuid(),
  organizacao_id uuid not null references organizacoes(id) on delete cascade,
  nivel text not null,
  area text not null,
  pessoas int not null check (pessoas >= 0)
);

-- Opções seguras que a pessoa vê (cada uma com pelo menos 5 pessoas).
create table recortes (
  id uuid primary key default gen_random_uuid(),
  organizacao_id uuid not null references organizacoes(id) on delete cascade,
  rotulo text not null,
  nivel text not null,
  area text,                            -- nulo quando a opção é só o nível
  pessoas int not null check (pessoas >= 5)
);

-- Organizações sem e-mail corporativo: impressões digitais da lista enviada pela contratante.
create table emails_permitidos (
  organizacao_id uuid not null references organizacoes(id) on delete cascade,
  impressao text not null,
  primary key (organizacao_id, impressao)
);

-- LISTA 1: quem já recebeu ingresso. Só a impressão digital do e-mail e quantos ingressos (máx. 2).
create table ingressos_emitidos (
  organizacao_id uuid not null references organizacoes(id) on delete cascade,
  impressao text not null,
  quantidade smallint not null default 1 check (quantidade between 1 and 2),
  primary key (organizacao_id, impressao)
);

-- Ingressos ainda não usados. Guarda só o resumo (hash) do código, nunca o código.
-- Apagado no primeiro uso.
create table ingressos_pendentes (
  hash_codigo text primary key,
  organizacao_id uuid not null references organizacoes(id) on delete cascade,
  valido_ate date not null
);

-- LISTA 2: sessões de resposta, ligadas só à chave de retomada (resumo/hash).
create table sessoes (
  id uuid primary key default gen_random_uuid(),
  organizacao_id uuid not null references organizacoes(id) on delete cascade,
  hash_chave text not null unique,
  recorte_id uuid references recortes(id) on delete set null,
  estado text not null default 'em_andamento' check (estado in ('em_andamento','concluida')),
  dia_inicio date not null default current_date,
  dia_conclusao date,
  perguntas int not null default 0
);

-- Cada pergunta e resposta. Só a versão com nomes trocados por papéis.
create table turnos (
  sessao_id uuid not null references sessoes(id) on delete cascade,
  ordem int not null,
  territorio text,
  pergunta text not null,
  resposta text,                        -- já sem nomes
  tem_cena boolean,
  marcas text[] not null default '{}',  -- vida_pessoal, cena_unica, relato_grave
  primary key (sessao_id, ordem)
);

-- Medição de custo de IA, somada por organização e dia (não por pessoa).
create table uso_ia (
  organizacao_id uuid not null references organizacoes(id) on delete cascade,
  dia date not null default current_date,
  chamadas int not null default 0,
  tokens_entrada bigint not null default 0,
  tokens_saida bigint not null default 0,
  segundos_audio int not null default 0,
  primary key (organizacao_id, dia)
);

-- Quem entra nas áreas restritas: o Tércio (admin) e cada contratante (só a própria organização).
create table acessos (
  user_id uuid primary key references auth.users(id) on delete cascade,
  papel text not null check (papel in ('admin','contratante')),
  organizacao_id uuid references organizacoes(id) on delete cascade,
  check ((papel = 'admin' and organizacao_id is null) or (papel = 'contratante' and organizacao_id is not null))
);

-- Painel com atraso: conta só sessões iniciadas até ontem.
create view painel_taxas with (security_invoker = true) as
select r.organizacao_id, r.id as recorte_id, r.rotulo, r.pessoas,
       count(s.id) filter (where s.dia_inicio < current_date) as iniciadas,
       count(s.id) filter (where s.estado = 'concluida' and s.dia_conclusao < current_date) as concluidas
from recortes r
left join sessoes s on s.recorte_id = r.id
group by r.organizacao_id, r.id, r.rotulo, r.pessoas;

-- Tudo fechado para o público. O servidor usa a chave de serviço.
do $$
declare t text;
begin
  foreach t in array array['organizacoes','dominios','grupos','recortes','emails_permitidos',
    'ingressos_emitidos','ingressos_pendentes','sessoes','turnos','uso_ia','acessos']
  loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from anon, authenticated', t);
  end loop;
end $$;
revoke all on painel_taxas from anon, authenticated;
