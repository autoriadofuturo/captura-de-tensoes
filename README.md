# Captura de tensões · Autoria do Futuro

Aplicativo de escuta anônima. Especificação: produto-captura-de-tensoes.md (pasta do projeto).

- `app/` páginas e rotas do servidor
- `lib/` cifra, banco, e-mail e entrevista com IA
- `supabase/migrations/` estrutura do banco (São Paulo)

Variáveis na Netlify: SUPABASE_URL, SUPABASE_SECRET_KEY, ANTHROPIC_API_KEY, SEGREDO_IMPRESSAO, MOSTRAR_CODIGO_NA_TELA (só em teste), OPENAI_API_KEY (transcrição da fala), EMAIL_USUARIO e EMAIL_SENHA_APP (envio pelo Google Workspace), ADMIN_SENHA (área do facilitador, mínimo 16 caracteres), ADMIN_TOTP_SEGREDO (segundo fator, criado em /admin/segundo-fator).

Chave da OpenAI: projeto padrão, permissão restrita (só Audio em Request). Basta para a transcrição.
