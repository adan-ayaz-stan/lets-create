-- Enable realtime replication for autonomous workflow tables.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'lc_agent_runs'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.lc_agent_runs;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'lc_agent_tasks'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.lc_agent_tasks;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'lc_agent_progress'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.lc_agent_progress;
  END IF;
END
$$;
