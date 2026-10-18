-- AR Home Gallery — Supabase Schema
-- Führe dieses Script im Supabase SQL Editor aus

-- 1. Markers Tabelle
CREATE TABLE IF NOT EXISTS public.markers (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title       TEXT NOT NULL,
  image_url   TEXT NOT NULL,
  video_url   TEXT NOT NULL,
  mind_url    TEXT NOT NULL,
  image_path  TEXT NOT NULL,
  video_path  TEXT NOT NULL,
  mind_path   TEXT NOT NULL,
  media_type  TEXT NOT NULL DEFAULT 'video',  -- 'video' | 'gif'
  active      BOOLEAN NOT NULL DEFAULT true,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Row Level Security aktivieren
ALTER TABLE public.markers ENABLE ROW LEVEL SECURITY;

-- 3. Admins: Supabase-Auth-Konten mit Schreibrechten (siehe MIGRATION-ADMIN-AUTH.md)
CREATE TABLE IF NOT EXISTS public.admins (
  user_id    UUID PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.admins ENABLE ROW LEVEL SECURITY;   -- keine Policies: nur über is_admin()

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

-- 4. Policy: Alle dürfen aktive Marker lesen (öffentlich für AR-Viewer), Admins alle
CREATE POLICY "Public read active markers" ON public.markers
  FOR SELECT TO anon, authenticated
  USING (active OR public.is_admin());

-- 5. Policy: Nur Admins dürfen schreiben
CREATE POLICY "Admins write markers" ON public.markers
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 6. Storage Buckets anlegen (manuell in Supabase Dashboard oder via API)
-- Bucket: marker-images  (Public)
-- Bucket: marker-videos  (Public)
-- Bucket: mind-files     (Public)

-- Storage Policies — für alle drei Buckets:
-- SELECT: public (für AR-Viewer)
-- INSERT/UPDATE/DELETE: nur Admins (für CMS)

-- Beispiel für marker-images:
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('marker-images', 'marker-images', true),
  ('marker-videos', 'marker-videos', true),
  ('mind-files',    'mind-files',    true)
ON CONFLICT (id) DO NOTHING;

-- Storage Policies
CREATE POLICY "Public read images" ON storage.objects
  FOR SELECT USING (bucket_id IN ('marker-images', 'marker-videos', 'mind-files'));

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

-- 7. Admin-Konto: unter Authentication → Users anlegen, Registrierung abschalten, dann
-- INSERT INTO public.admins (user_id) SELECT id FROM auth.users WHERE email = '…';
