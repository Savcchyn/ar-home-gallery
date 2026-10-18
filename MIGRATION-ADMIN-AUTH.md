# Migration: Admin-Login über Supabase Auth

## Warum

Bisher wurde das Admin-Passwort nur im Browser geprüft (`VITE_ADMIN_PASSWORD`). Vite schreibt alle `VITE_*`-Variablen in das öffentliche JavaScript-Bundle, das Passwort ist also für jeden lesbar, der die Seite öffnet. Außerdem darf laut `supabase-schema.sql` der öffentliche Anon-Key Marker und Dateien anlegen, ändern und löschen (`"Anon write"`, `"Anon upload"`, `"Anon update"`, `"Anon delete"`). Damit kann jeder auch ohne Admin-Seite die Galerie verändern.

Nach der Migration gilt:

- Login mit E-Mail und Passwort über **Supabase Auth**. Im Frontend steckt kein Geheimnis mehr.
- Schreiben dürfen nur Konten, die in der Tabelle `public.admins` stehen. Das prüfen **Row Level Security** und die Storage-Policies auf dem Server.
- Der AR-Viewer liest weiterhin ohne Login, aber nur aktive Marker.

## Reihenfolge

Die Reihenfolge ist wichtig, damit die Seite zwischendurch nicht ausfällt.

1. **Admin-Konto anlegen.** Supabase Dashboard → *Authentication → Users → Add user → Create new user*. E-Mail und ein **neues** starkes Passwort eingeben (nicht das alte, es ist öffentlich). „Auto Confirm User“ aktivieren.
2. **Registrierung abschalten.** In den Auth-Einstellungen *Allow new users to sign up* deaktivieren. Die Bezeichnung kann je nach Dashboard-Version leicht abweichen.
3. **SQL Teil 1 ausführen.** SQL Editor → aus `supabase-admin-auth.sql` nur **TEIL 1** einfügen, `ADMIN-EMAIL@example.com` durch die Adresse aus Schritt 1 ersetzen, ausführen. Die Kontrollabfrage am Ende muss genau diese Adresse zeigen.
   *Ab hier ändert sich für die laufende Seite noch nichts.*
4. **Neuen Code deployen** (Branch `fix/admin-supabase-auth` mergen, Vercel baut neu). Dann `/admin` öffnen, mit E-Mail und Passwort anmelden und kurz prüfen, ob das Dashboard lädt.
5. **SQL Teil 2 ausführen.** Damit verliert der Anon-Key alle Schreibrechte. Danach in der Kontrollabfrage prüfen, dass keine Schreib-Policy (INSERT/UPDATE/DELETE/ALL) mehr für `{public}` oder `{anon}` übrig ist.
   Dann testen:
   - Im Admin einen Marker umbenennen und wieder zurückbenennen.
   - Den AR-Viewer öffnen. Die Marker müssen weiter laden.
6. **Altes Passwort entfernen.** In Vercel unter *Settings → Environment Variables* `VITE_ADMIN_PASSWORD` löschen, ebenso in `.env.local` und `.env.example`.
7. **Altes Passwort ändern, wo es noch verwendet wird.** Es war öffentlich lesbar. Falls es anderswo im Einsatz ist, dort ändern.

## Weitere Admins

Konto wie in Schritt 1 anlegen, dann im SQL Editor ausführen:

```sql
INSERT INTO public.admins (user_id)
SELECT id FROM auth.users WHERE email = 'neue-adresse@example.com'
ON CONFLICT DO NOTHING;
```

Entfernen: `DELETE FROM public.admins WHERE user_id = (SELECT id FROM auth.users WHERE email = '…');`

## Notfall: Teil 2 zurücknehmen

Falls nach Teil 2 etwas klemmt, stellt dies den alten (unsicheren) Zustand wieder her:

```sql
DROP POLICY IF EXISTS "Public read active markers" ON public.markers;
DROP POLICY IF EXISTS "Admins write markers"       ON public.markers;
CREATE POLICY "Public read" ON public.markers FOR SELECT USING (true);
CREATE POLICY "Anon write"  ON public.markers FOR ALL    USING (true);

DROP POLICY IF EXISTS "Admins upload marker files" ON storage.objects;
DROP POLICY IF EXISTS "Admins update marker files" ON storage.objects;
DROP POLICY IF EXISTS "Admins delete marker files" ON storage.objects;
CREATE POLICY "Anon upload" ON storage.objects FOR INSERT WITH CHECK (bucket_id IN ('marker-images', 'marker-videos', 'mind-files'));
CREATE POLICY "Anon update" ON storage.objects FOR UPDATE USING      (bucket_id IN ('marker-images', 'marker-videos', 'mind-files'));
CREATE POLICY "Anon delete" ON storage.objects FOR DELETE USING      (bucket_id IN ('marker-images', 'marker-videos', 'mind-files'));
```
