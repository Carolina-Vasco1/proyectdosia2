-- =====================================================================
-- DOSIA · Esquema de base de datos para Supabase (PostgreSQL + pgvector)
-- Ejecutar completo en: Supabase > SQL Editor > New query > Run
-- =====================================================================

create extension if not exists vector;

-- ---------- Dominio MEDICAMENTOS ----------
create table if not exists medicamentos (
  id             uuid primary key,
  nombre         text not null,
  dosis          text not null,
  cantidad       int  not null default 1 check (cantidad between 1 and 10),
  horarios       text[] not null,
  compartimento  int  not null check (compartimento between 1 and 6),
  activo         boolean not null default true,
  actualizado_en timestamptz not null default now()
);

-- Toma CONFIRMADA por el usuario ("Ya la tomé")
create table if not exists tomas (
  id             uuid primary key,
  medicamento_id uuid not null references medicamentos(id),
  fecha          date not null,
  horario        text not null,
  confirmada_en  timestamptz not null default now()
);
create index if not exists tomas_fecha_idx on tomas(fecha);

-- ---------- Dominio PASTILLERO ----------
-- Dosis DISPENSADA por el pastillero (el dispositivo la dejó lista)
create table if not exists dispensaciones (
  id             uuid primary key,
  medicamento_id uuid references medicamentos(id),
  compartimento  int not null,
  horario        text not null,
  rtc            text,
  recibida_en    timestamptz not null default now()
);
create index if not exists dispensaciones_fecha_idx on dispensaciones(recibida_en);

create table if not exists pastillero_estado (
  dispositivo_id text primary key,
  conectado      boolean not null default false,
  bateria        int not null default 100,
  con_luz        boolean not null default true,
  rtc            text,
  compartimentos jsonb not null default '[]',
  actualizado_en timestamptz not null default now()
);

-- ---------- Dominio ASISTENTE (RAG con pgvector) ----------
-- gemini-embedding-001 genera vectores de 3072 dimensiones
create table if not exists documentos (
  id        uuid primary key default gen_random_uuid(),
  content   text,
  metadata  jsonb,
  embedding vector(3072)
);

-- Función de búsqueda por similitud usada por LangChain (SupabaseVectorStore)
create or replace function match_documents (
  query_embedding vector(3072),
  match_count int default null,
  filter jsonb default '{}'
) returns table (id uuid, content text, metadata jsonb, similarity float)
language plpgsql as $$
begin
  return query
  select d.id, d.content, d.metadata, 1 - (d.embedding <=> query_embedding) as similarity
  from documentos d
  where d.metadata @> filter
  order by d.embedding <=> query_embedding
  limit match_count;
end;
$$;

-- Proyecto académico: se desactiva RLS para usar la service_role key desde el backend.
-- (El backend es el único que habla con Supabase; la app nunca ve esta clave.)
alter table medicamentos      disable row level security;
alter table tomas             disable row level security;
alter table dispensaciones    disable row level security;
alter table pastillero_estado disable row level security;
alter table documentos        disable row level security;

-- Permisos para la clave service_role (en proyectos nuevos de Supabase no se dan solos)
grant usage on schema public to service_role;
grant all on all tables    in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
