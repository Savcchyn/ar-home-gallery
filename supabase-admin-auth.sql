-- AR Home Gallery — Admin-Login über Supabase Auth
-- Reihenfolge und Hintergrund: siehe MIGRATION-ADMIN-AUTH.md
-- Im Supabase SQL Editor ausführen — TEIL 1 und TEIL 2 getrennt, mit dem Deploy dazwischen.


-- ══════════════════════════════════════════════════════════════════════
-- TEIL 1 — vor dem Deploy des neuen Codes
-- Legt Admin-Liste und Prüffunktion an. Ändert noch keine Rechte, die
-- bisherige Seite läuft unverändert weiter.
-- ══════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS public.admins (
  user_id    UUID PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- RLS ohne Policies: die Tabelle ist über die API weder les- noch schreibbar,
-- nur is_admin() (SECURITY DEFINER) schaut hinein.
ALTER TABLE public.admins ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.admins WHERE user_id = auth.uid())
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated;

-- Admin-Konto eintragen (vorher unter Authentication → Users anlegen).
-- E-Mail-Adresse anpassen:
INSERT INTO public.admins (user_id)
SELECT id FROM auth.users WHERE email = 'ADMIN-EMAIL@example.com'
ON CONFLICT DO NOTHING;

-- Kontrolle: muss genau die Admin-Adresse zeigen
SELECT u.email FROM public.admins a JOIN auth.users u ON u.id = a.user_id;


-- ══════════════════════════════════════════════════════════════════════
-- TEIL 2 — erst NACH dem Deploy und einem erfolgreichen Admin-Login
-- Entzieht dem öffentlichen Anon-Key alle Schreibrechte.
-- ══════════════════════════════════════════════════════════════════════

-- Marker-Tabelle
DROP POLICY IF EXISTS "Public read"                ON public.markers;
DROP POLICY IF EXISTS "Anon write"                 ON public.markers;
DROP POLICY IF EXISTS "Public read active markers" ON public.markers;
DROP POLICY IF EXISTS "Admins write markers"       ON public.markers;

-- Der AR-Viewer liest nur aktive Marker; Admins sehen alle
CREATE POLICY "Public read active markers" ON public.markers
  FOR SELECT TO anon, authenticated
  USING (active OR public.is_admin());

CREATE POLICY "Admins write markers" ON public.markers
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Storage: Lesen bleibt öffentlich ("Public read images"), Schreiben nur für Admins
DROP POLICY IF EXISTS "Anon upload"                ON storage.objects;
DROP POLICY IF EXISTS "Anon update"                ON storage.objects;
DROP POLICY IF EXISTS "Anon delete"                ON storage.objects;
DROP POLICY IF EXISTS "Admins upload marker files" ON storage.objects;
DROP POLICY IF EXISTS "Admins update marker files" ON storage.objects;
DROP POLICY IF EXISTS "Admins delete marker files" ON storage.objects;

CREATE POLICY "Admins upload marker files" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id IN ('marker-images', 'marker-videos', 'mind-files') AND public.is_admin());

CREATE POLICY "Admins update marker files" ON storage.objects
  FOR UPDATE TO authenticated
  USING      (bucket_id IN ('marker-images', 'marker-videos', 'mind-files') AND public.is_admin())
  WITH CHECK (bucket_id IN ('marker-images', 'marker-videos', 'mind-files') AND public.is_admin());

CREATE POLICY "Admins delete marker files" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id IN ('marker-images', 'marker-videos', 'mind-files') AND public.is_admin());

-- Kontrolle: Es darf keine INSERT/UPDATE/DELETE/ALL-Policy mehr geben, deren
-- roles {public} oder {anon} enthält. Falls doch (z. B. im Dashboard angelegte
-- Policies mit anderem Namen): mit DROP POLICY "<name>" ON <tabelle>; entfernen.
SELECT schemaname, tablename, policyname, roles, cmd
FROM pg_policies
WHERE (schemaname = 'public' AND tablename = 'markers')
   OR (schemaname = 'storage' AND tablename = 'objects')
ORDER BY schemaname, tablename, cmd;
