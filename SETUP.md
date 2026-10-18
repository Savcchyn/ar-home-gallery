# AR Home Gallery — Setup Anleitung

## 1. Supabase einrichten

1. Gehe zu [supabase.com](https://supabase.com) → Neues Projekt erstellen
2. Im **SQL Editor** → `supabase-schema.sql` aus diesem Projekt einfügen und ausführen
3. Unter **Project Settings → API** kopiere:
   - `Project URL`
   - `anon public` Key
4. Admin-Konto: **Authentication → Users → Add user** (E-Mail + Passwort, „Auto Confirm User“), in den Auth-Einstellungen *Allow new users to sign up* deaktivieren, dann im SQL Editor:
   ```sql
   INSERT INTO public.admins (user_id) SELECT id FROM auth.users WHERE email = 'deine-adresse@example.com';
   ```

## 2. .env.local ausfüllen

```env
VITE_SUPABASE_URL=https://dein-projekt.supabase.co
VITE_SUPABASE_ANON_KEY=dein-anon-key
```

## 3. Lokal testen

```bash
npm run dev
# → http://localhost:3000       AR Viewer (öffentlich)
# → http://localhost:3000/admin CMS (Login mit dem Admin-Konto)
```

## 4. Netlify Deployment

1. Repo auf GitHub pushen
2. Netlify → "Add new site" → GitHub Repo wählen
3. Build settings (werden automatisch aus `netlify.toml` erkannt):
   - Build command: `npm run build`
   - Publish directory: `dist`
4. **Environment Variables** in Netlify eintragen:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
5. Deploy starten

## 5. AR-Marker hinzufügen

1. `/admin` öffnen → mit E-Mail und Passwort des Admin-Kontos anmelden
2. **Upload** → Titel eingeben, Marker-Bild + WebM-Video hochladen
3. `.mind`-Datei wird automatisch im Browser generiert (ca. 10–30 Sek.)
4. Alles wird automatisch in Supabase hochgeladen
5. **QR & Link** → QR Code als PNG laden und ausdrucken

## 6. Video mit transparentem Hintergrund (WebM Alpha)

Tools zum Erstellen von WebM mit Alpha-Kanal:
- **Adobe After Effects** → Media Encoder → WebM mit Alpha
- **DaVinci Resolve** (kostenlos) → Export WebM
- **FFmpeg**: `ffmpeg -i input.mov -c:v libvpx-vp9 -pix_fmt yuva420p output.webm`

## Projektstruktur

```
src/
├── ar/
│   └── ARViewer.jsx        # Öffentlicher AR-Viewer (MindAR + A-Frame)
├── admin/
│   ├── AdminApp.jsx        # Routing + Auth Guard
│   ├── AdminLayout.jsx     # Sidebar Navigation
│   ├── LoginPage.jsx       # Login (E-Mail + Passwort)
│   ├── Dashboard.jsx       # Marker Übersicht
│   ├── UploadPage.jsx      # Upload Flow (3 Schritte)
│   └── QRPage.jsx          # QR Code Generator
├── components/
│   └── MindFileCompiler.jsx # .mind Datei Generierung
└── lib/
    ├── supabase.js         # Supabase Client + Storage Helpers
    ├── markers.js          # CRUD für Marker
    └── auth.js             # Admin-Login über Supabase Auth
```
