-- Row Level Security en todas las tablas, sin politicas: nadie que entre por
-- la Data API de Supabase (roles anon y authenticated) puede leer ni escribir.
-- La app se conecta con el usuario duenio de las tablas, que no queda limitado.
-- Toda tabla nueva tiene que activarlo en su migracion (lo controla un test).
DO $$
DECLARE t record;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
  END LOOP;
END $$;
