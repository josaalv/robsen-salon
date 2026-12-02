-- Modo mantenimiento: bloquea el acceso a todo el sistema (incluso a quien
-- ya tenía sesión iniciada) con una pantalla honesta de "en mantenimiento,
-- contacta a soporte técnico" — para ventanas de trabajo como rotar
-- credenciales de todo el equipo sin que alguien entre a medias. Se lee
-- públicamente (config ya tiene select abierto a anon) para poder mostrar
-- la pantalla ANTES del login, no solo después de autenticarse.
alter table config add column if not exists mantenimiento boolean not null default false;
alter table config add column if not exists mantenimiento_mensaje text;
