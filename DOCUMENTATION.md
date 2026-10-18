# AR Home Gallery — Projektdokumentation

## Überblick

AR Home Gallery ist eine webbasierte Augmented Reality Anwendung für Kunstgalerien und Privaträume. Besucher scannen einen QR-Code, öffnen die Kamera im Browser und halten das Handy auf ein Bild an der Wand — darüber erscheint automatisch ein Video oder animiertes GIF als AR-Overlay. Kein App-Download nötig.

**Live-URL:** https://ar-home-gallery-2-1n45.vercel.app  
**Admin-Panel:** https://ar-home-gallery-2-1n45.vercel.app/admin

---

## Tech Stack

| Bereich | Technologie |
|---|---|
| Frontend | React 18 + Vite |
| Routing | React Router v6 |
| AR Engine | MindAR.js 1.2.5 (Image Tracking) |
| 3D Rendering | A-Frame + Three.js |
| GIF Decoding | omggif (CDN) |
| Datenbank & Storage | Supabase (PostgreSQL + Storage) |
| Styling | Tailwind CSS 3 + Custom CSS |
| Hosting | Vercel (HTTPS) |
| QR Code | qrcode.react |

---

## Architektur

```
ar-home-gallery/
├── public/
│   └── ar-viewer.html        # Standalone AR-Viewer (kein React/Vite)
├── src/
│   ├── admin/
│   │   ├── AdminApp.jsx       # Router für Admin-Bereich
│   │   ├── AdminLayout.jsx    # Sidebar-Navigation
│   │   ├── Dashboard.jsx      # Markerübersicht + Verwaltung
│   │   ├── LoginPage.jsx      # Login (E-Mail + Passwort)
│   │   ├── MarkersPage.jsx    # Bildübersicht aller Marker
│   │   ├── QRPage.jsx         # QR-Code + Link
│   │   └── UploadPage.jsx     # Marker hochladen (3-Schritt)
│   ├── components/
│   │   └── MindFileCompiler.jsx  # In-Browser .mind Kompilierung
│   ├── lib/
│   │   ├── auth.js            # Admin-Login über Supabase Auth
│   │   ├── markers.js         # Supabase CRUD für Marker
│   │   └── supabase.js        # Supabase Client + Storage Helpers
│   ├── App.jsx                # Root Router (/ → AR, /admin → CMS)
│   └── index.css              # Global Styles + Liquid Glass Components
├── vercel.json                # Build-Config + SPA Rewrite
└── tailwind.config.js         # Design Tokens
```

---

## Wie es funktioniert

### AR-Viewer (`public/ar-viewer.html`)

Der AR-Viewer ist eine **standalone HTML-Datei** ohne React-Abhängigkeiten, die direkt per URL aufgerufen wird.

**Ablauf beim Öffnen:**

1. Supabase-Credentials werden aus URL-Parametern (`?u=...&k=...`) gelesen
2. Alle aktiven Marker werden aus der Datenbank geladen
3. Alle Target-Bilder werden als `HTMLImageElement` geladen
4. MindAR-Compiler kompiliert alle Bilder **live im Browser** zu einer einzigen `.mind`-Datei (dauert 10–30 Sek. je nach Anzahl)
5. A-Frame-Szene wird mit dem kompilierten Target aufgebaut
6. Bei Erkennung eines Bildes (`targetFound`) wird das zugehörige Video/GIF als Three.js-Overlay dargestellt

**Wichtig:** MindAR unterstützt keine komma-getrennten `.mind`-Dateien — alle Targets müssen in einer einzigen Datei kompiliert sein.

### Video-Rendering

- **MP4/WebM:** `THREE.VideoTexture` direkt auf `a-plane` mit `MeshBasicMaterial`
- **GIF:** Frame-by-Frame Dekodierung via `omggif` → `CanvasTexture` → Animations-Loop mit `setTimeout`
- Beide verwenden `tex.colorSpace = THREE.SRGBColorSpace` + `toneMapped: false` für korrekte Farbwiedergabe

### MindAR-Filter (Tracking-Stabilität)

```
filterMinCF: 0.0001   // Minimale Cutoff-Frequenz — niedrig = glatteres Tracking im Stillstand
filterBeta:  0.1      // Geschwindigkeitskoeffizient — niedrig = weniger Zittern
warmupTolerance: 10   // Frames bis Overlay erscheint (für stabile Erstkennung)
missTolerance:   50   // Frames bis Overlay verschwindet (verhindert Flackern)
maxTrack: N           // Anzahl gleichzeitig trackbarer Marker (= Anzahl aktiver Marker)
```

### Admin CMS

Geschützter Bereich unter `/admin`. Login mit E-Mail und Passwort über **Supabase Auth** (Session in `sessionStorage`). Schreiben dürfen nur Konten aus der Tabelle `public.admins`. Das erzwingen Row Level Security und die Storage-Policies auf dem Server (`supabase-admin-auth.sql`, Umstellung siehe `MIGRATION-ADMIN-AUTH.md`). Im Frontend-Bundle steckt kein Passwort.

**Upload-Flow (3 Schritte):**
1. **Dateien:** Titel eingeben, Target-Bild (JPG/PNG) + Overlay-Video (MP4/GIF) auswählen
2. **Kompilieren:** MindAR-Compiler generiert `.mind`-Datei im Browser
3. **Hochladen:** Alle 3 Dateien + Metadaten werden zu Supabase hochgeladen

---

## Supabase Setup

### Datenbank-Tabelle: `markers`

| Spalte | Typ | Beschreibung |
|---|---|---|
| `id` | UUID | Primärschlüssel (wird beim Upload generiert) |
| `title` | text | Anzeigename des Markers |
| `image_url` | text | Öffentliche URL des Target-Bildes |
| `video_url` | text | Öffentliche URL des Overlay-Videos/GIFs |
| `mind_url` | text | Öffentliche URL der `.mind`-Datei |
| `image_path` | text | Storage-Pfad (für Löschung) |
| `video_path` | text | Storage-Pfad |
| `mind_path` | text | Storage-Pfad |
| `media_type` | text | `"video"` oder `"gif"` |
| `active` | boolean | Ob Marker im AR-Viewer geladen wird |
| `created_at` | timestamp | Erstellungsdatum |

### Storage Buckets

| Bucket | Inhalt |
|---|---|
| `images` | Target-Bilder (JPG/PNG) |
| `videos` | Overlay-Medien (MP4, GIF) |
| `mind-files` | Kompilierte `.mind`-Dateien |

Alle Buckets sind **öffentlich** (keine Auth für Lesezugriff nötig).

---

## Umgebungsvariablen

Datei: `.env.local` (nicht in Git committed)

```env
VITE_SUPABASE_URL=https://zeyoufxdmuubqpbotywc.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGci...
VITE_APP_URL=https://ar-home-gallery-2-1n45.vercel.app
```

In Vercel müssen diese als **Environment Variables** im Projekt-Dashboard eingetragen sein.

---

## Deployment (Vercel)

`vercel.json`:
```json
{
  "installCommand": "npm install --ignore-scripts",
  "buildCommand": "npm run build",
  "outputDirectory": "dist",
  "rewrites": [
    { "source": "/((?!ar-viewer.html).*)", "destination": "/index.html" }
  ]
}
```

- `--ignore-scripts`: Verhindert nativen Build des `canvas`-Pakets (schlägt auf Vercel fehl)
- Rewrite-Regel: Alle Routen außer `ar-viewer.html` werden zu `index.html` weitergeleitet (SPA-Verhalten). `ar-viewer.html` wird direkt ausgeliefert.

---

## Design System

### Farbpalette

| Token | Wert | Verwendung |
|---|---|---|
| Hauptfarbe | `#2300FB` | Hintergrund, Buttons (Schrift) |
| Weiß | `#ffffff` | Text, Primär-Buttons |
| Glass BG | `rgba(255,255,255,0.10)` | Cards/Kacheln |
| Glass Border | `rgba(255,255,255,0.22)` | Card-Rahmen |
| Aktiv-Grün | `#7dffa0` | Status-Badges |
| Fehler-Rot | `#ff9090` | Fehlermeldungen |

### Liquid Glass

Cards verwenden `backdrop-filter: blur(28px) saturate(180%)` mit semitransparentem Hintergrund. Dies erfordert HTTPS oder localhost.

### Typografie

Schrift: `Futura` → `Century Gothic` → `Trebuchet MS` → `system-ui`  
Alle Labels: uppercase + `letter-spacing: 0.08–0.16em`

---

## Bekannte Einschränkungen

- **Kompilierungszeit:** Bei jedem AR-Viewer-Start werden alle Target-Bilder neu kompiliert (10–30 Sek.). Eine Optimierung wäre, die kombinierte `.mind`-Datei in Supabase zu cachen.
- **GIF-Größe:** Große GIFs (>10 MB) können den Browser-Speicher überlasten, da alle Frames dekodiert und im RAM gehalten werden.
- **iOS Autoplay:** Videos müssen `muted: true` sein — Audio ist im AR-Viewer standardmäßig stumm (Nutzer kann per 🔊 aktivieren).
- **Tracking-Qualität:** MindAR erkennt kontrastreiche, detailreiche Bilder am besten. Einfarbige oder sehr kleine Bilder können schwer zu tracken sein.
- **Max. Marker:** MindAR empfiehlt maximal 15 gleichzeitig kompilierte Targets.

---

## Lokale Entwicklung

```bash
# Dependencies installieren
npm install

# Dev-Server starten
npm run dev

# Build
npm run build
```

Admin-Panel: http://localhost:3000/admin  
AR-Viewer: http://localhost:3000/ar-viewer.html  
*(Kamera funktioniert lokal nur über HTTPS oder mit speziellen Browser-Flags)*
