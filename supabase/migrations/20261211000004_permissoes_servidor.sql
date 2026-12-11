-- Só o servidor do aplicativo (service_role) lê e grava. anon e authenticated continuam sem acesso.
grant select, insert, update, delete on all tables in schema public to service_role;
