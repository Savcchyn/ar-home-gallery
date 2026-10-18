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
| `.mind`-Zusammenführung / -Analyse | @msgpack/msgpack |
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
│   │   ├── LoginPage.jsx      # Passwort-Login
│   │   ├── MarkersPage.jsx    # Bildübersicht aller Marker
│   │   ├── QRPage.jsx         # QR-Code + Link
│   │   └── UploadPage.jsx     # Marker hochladen (3-Schritt)
│   ├── components/
│   │   └── MindFileCompiler.jsx  # In-Browser .mind Kompilierung
│   ├── lib/
│   │   ├── auth.js            # Passwort-Auth (sessionStorage)
│   │   ├── markers.js         # Supabase CRUD für Marker
│   │   ├── markerQuality.js   # Tracking-Qualität aus .mind-Daten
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
3. Die vorkompilierten `.mind`-Dateien aller Marker werden **sofort und parallel** geladen (noch auf dem Startbildschirm), im Cache API des Browsers gespeichert (`ar-mind-v1`) und per msgpack zu einer Multi-Target-Datei zusammengeführt. Kaputte/veraltete Dateien werden übersprungen, ohne die übrigen Marker zu verschieben.
4. Nach Tipp auf „Start“ wird die A-Frame-Szene aufgebaut. Die Kamera läuft mit dem Browser-Standard (Safari: 640×480). MindAR sucht Bilder immer in einem 256-px-Fenster um die Bildmitte, eine höhere Auflösung verkleinert dieses Fenster relativ zum Bild. Mit `?cam=720` lässt sich das testen.
5. Bei Erkennung eines Bildes (`targetFound`) wird das zugehörige Video/GIF als Three.js-Overlay dargestellt
6. Sobald AR läuft, werden die Overlay-Medien im Hintergrund vorgeladen (kleinste zuerst, eine Datei nach der anderen, max. 60 MB). Wird ein Bild erkannt, dessen Medium noch fehlt, pausiert das Vorladen, bis dieses Medium läuft.

**Wichtig:** MindAR unterstützt keine komma-getrennten `.mind`-Dateien — alle Targets müssen in einer einzigen Datei kompiliert sein.

### Video-Rendering

- **MP4/WebM:** `THREE.VideoTexture` direkt auf `a-plane` mit `MeshBasicMaterial`
- **GIF:** `omggif` dekodiert **jeweils nur den nächsten Frame** auf einen Puffer (inkl. GIF-Disposal) → `CanvasTexture` → Loop mit `setTimeout`. Früher wurden alle Frames vorab dekodiert — bei 40-MB-GIFs mehrere hundert MB RAM.
- Das Overlay wird **in die Fläche des Marker-Bildes eingepasst** (wie CSS `object-fit: contain`, `containPlane`). Das ganze Video bleibt sichtbar, die Proportionen bleiben erhalten, nichts wird abgeschnitten. Weicht das Seitenverhältnis ab, scheint das Bild an den Seiten bzw. oben/unten durch.
- Beide verwenden `tex.colorSpace = THREE.SRGBColorSpace` + `toneMapped: false` für korrekte Farbwiedergabe
- Nach Verlust des Markers läuft das Medium noch 3 Sek. weiter, damit ein schnelles Wiederfinden nahtlos ist; das Overlay blendet weich aus/ein.

### Tracking-Stabilität

MindARs eingebauter One-Euro-Filter glättet die 16 Einträge der Pose-Matrix einzeln. Mit starken Werten (früher `filterMinCF: 0.0001`, `filterBeta: 0.1`) lief die Rotation der Position um Sekunden hinterher — das Overlay hing nach, war verkippt und saß neben dem Bild. Jetzt:

```
filterMinCF: 10, filterBeta: 0   // MindAR-Filter praktisch aus
warmupTolerance: 3               // Frames bis Overlay erscheint
missTolerance:   5               // Frames bis Overlay verschwindet (früher 50: Overlay blieb ~2 s an falscher Stelle stehen)
maxTrack: 1                      // bei >1 läuft die Erkennung in jedem Frame mit und bremst das Tracking
```

Geglättet wird stattdessen in der A-Frame-Komponente `smooth-pose`: Position, Rotation und Skalierung getrennt, adaptiv nach Geschwindigkeit (ruhig im Stillstand, folgt schnell bei Bewegung), in Bildschirm-Framerate. Beim Wiederfinden springt das Overlay direkt an die neue Stelle.

**Wiederfinden im selben Frame** (`enableRedetection`): MindARs Template-Tracker verliert ein Bild, sobald weniger als 4 seiner Tracking-Punkte passen. Bilder mit großen Farbflächen (z. B. Nazar) wurden deshalb erkannt, aber nie angezeigt. Scheitert das Tracking, sucht der Viewer das Bild im selben Frame per Feature-Erkennung in einem Fenster um seine letzte Position und macht mit dieser Pose weiter.

**Bildausschnitt-Targets:** Eine `.mind`-Datei kann ein Feld `crop` enthalten (`x, y, width, height, imageWidth, imageHeight` in Pixeln des Original-Bildes). Dann wurde nur der detailreichste Ausschnitt als Target kompiliert. Der Viewer legt das Overlay trotzdem über das ganze Bild (`overlayLayout`).

**Test-Parameter** (an die Viewer-URL anhängen, z. B. `&debug&pbeta=12`):

| Parameter | Standard | Wirkung |
|---|---|---|
| `debug` | – | Log-Ausgabe auf dem Bildschirm (u. a. Kameraauflösung) |
| `pmin` / `rmin` | 1.0 | Glättung von Position/Rotation im Stillstand (Hz, kleiner = ruhiger) |
| `pbeta` / `rbeta` | 8 / 5 | Wie schnell Position/Rotation bei Bewegung folgen (größer = weniger Nachziehen) |
| `cam` | 0 | Angeforderte Kamera-Auflösung (kurze Seite), `0` = Browser-Standard |
| `track` | 1 | Gleichzeitig getrackte Marker |
| `redetect` | 1 | `0` schaltet das Wiederfinden im selben Frame ab |
| `warm` / `miss` | 3 / 5 | Frames bis Ein-/Ausblenden |
| `prefetch` | 60 | MB, die im Hintergrund vorgeladen werden (`0` = aus) |

### Admin CMS

Passwortgeschützter Bereich unter `/admin`. Passwort wird in `.env.local` als `VITE_ADMIN_PASSWORD` gesetzt und in `sessionStorage` gespeichert.

**Upload-Flow (3 Schritte):**
1. **Dateien:** Titel eingeben, Target-Bild (JPG/PNG) + Overlay-Video (MP4/GIF) auswählen. Warnungen bei großen Dateien (Video > 8 MB, GIF > 10 MB, Video > 1920 px)
2. **Kompilieren:** MindAR-Compiler generiert `.mind`-Datei im Browser (`src/lib/compileTarget.js`). Bewertet das ganze Bild nicht „Gut“, werden zusätzlich bis zu 4 Ausschnitte kompiliert: der Rahmen ohne leere Ränder und die dichtesten Fenster in drei Größen. Gewinnt ein Ausschnitt mit mindestens 2 Tracking-Punkten mehr, wird er verwendet.
3. **Hochladen:** Zeigt die **Tracking-Qualität** des Bildes, dann werden alle 3 Dateien + Metadaten zu Supabase hochgeladen (`cacheControl` 1 Jahr; ersetzte Videos bekommen einen neuen Dateinamen)

**Tracking-Qualität** (`src/lib/markerQuality.js`, auch als Badge im Dashboard): MindAR verfolgt ein erkanntes Bild auf einer 128-px-Version und verliert es, sobald weniger als 4 dieser Tracking-Punkte im Kamerabild passen. Bewertung: < 8 Punkte = *Kritisch*, < 16 = *Schwach*, sonst *Gut*.

**Dashboard:**
- **„▶ Video ansehen“:** Zeigt das Overlay-Video bzw. GIF direkt über dem Marker-Bild, so wie es in AR platziert wird.
- **„✦ Tracking verbessern“** (nur bei Schwach/Kritisch): Kompiliert das Target neu, mit Ausschnitt-Suche wie beim Upload. Ist das Ergebnis besser, wird die neue `.mind`-Datei unter neuem Dateinamen gespeichert und die alte gelöscht.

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
VITE_ADMIN_PASSWORD=dein-admin-passwort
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

- **GIF-Größe:** GIFs werden erst beim Erkennen komplett geladen (Dateien > 40 MB brauchen mobil entsprechend lange) und liegen danach komplett im Speicher.
- **Transparenz:** MP4 (H.264) hat keinen Alpha-Kanal. WebM-Transparenz zeigt Safari auf dem iPhone nicht an — dort wäre HEVC mit Alpha nötig (wird noch nicht unterstützt). Transparenz auf allen Geräten derzeit nur per GIF.
- **iOS Autoplay:** Videos müssen `muted: true` sein — Audio ist im AR-Viewer standardmäßig stumm (Nutzer kann per 🔊 aktivieren).
- **Tracking-Qualität:** MindAR erkennt kontrastreiche, detailreiche Bilder am besten. Einfarbige oder sehr kleine Bilder können schwer zu tracken sein.
- **Max. Marker:** MindAR empfiehlt maximal 15 gleichzeitig kompilierte Targets.
- **Admin-Schutz:** Das Admin-Passwort wird nur im Browser geprüft. Vite schreibt `VITE_ADMIN_PASSWORD` ins öffentliche JS-Bundle, und der Anon-Key darf laut Schema schreiben. Der Admin-Bereich bietet also keinen echten Schutz (bewusste Entscheidung, Oktober 2026). Eine fertige Variante mit Supabase Auth und RLS liegt im Branch `fix/admin-supabase-auth`.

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
