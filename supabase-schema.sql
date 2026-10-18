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

-- 3. Policy: Alle dürfen Marker lesen (öffentlich für AR-Viewer)
CREATE POLICY "Public read" ON public.markers
  FOR SELECT USING (true);

-- 4. Policy: Nur authentifizierte User dürfen schreiben
-- (Wir nutzen den Anon Key im Frontend, daher volle Rechte für INSERT/UPDATE/DELETE)
-- Für mehr Sicherheit: Service Role Key nur im Backend verwenden
CREATE POLICY "Anon write" ON public.markers
  FOR ALL USING (true);

-- 5. Storage Buckets anlegen (manuell in Supabase Dashboard oder via API)
-- Bucket: marker-images  (Public)
-- Bucket: marker-videos  (Public)
-- Bucket: mind-files     (Public)

-- Storage Policies — für alle drei Buckets:
-- SELECT: public (für AR-Viewer)
-- INSERT/UPDATE/DELETE: anon (für CMS)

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

CREATE POLICY "Anon upload" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id IN ('marker-images', 'marker-videos', 'mind-files'));

CREATE POLICY "Anon update" ON storage.objects
  FOR UPDATE USING (bucket_id IN ('marker-images', 'marker-videos', 'mind-files'));

CREATE POLICY "Anon delete" ON storage.objects
  FOR DELETE USING (bucket_id IN ('marker-images', 'marker-videos', 'mind-files'));
