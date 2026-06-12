import { useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'

export default function QRPage() {
  const [copied, setCopied] = useState(false)
  const [customUrl, setCustomUrl] = useState('')

  // VITE_APP_URL has priority (set in .env.local or Netlify env vars)
  // Falls back to window.location.origin (works correctly on Netlify)
  const configuredUrl = import.meta.env.VITE_APP_URL || window.location.origin
  const arUrl = (customUrl.trim() || configuredUrl).replace(/\/$/, '')

  async function handleCopy() {
    await navigator.clipboard.writeText(arUrl)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  function handleDownloadQR() {
    const svg = document.getElementById('ar-qr-code')
    const svgData = new XMLSerializer().serializeToString(svg)
    const canvas = document.createElement('canvas')
    const size = 512
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, size, size)
    const img = new Image()
    const blob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    img.onload = () => {
      ctx.drawImage(img, 0, 0, size, size)
      URL.revokeObjectURL(url)
      const a = document.createElement('a')
      a.download = 'ar-gallery-qr.png'
      a.href = canvas.toDataURL('image/png')
      a.click()
    }
    img.src = url
  }

  const isLocalhost = arUrl.includes('localhost') || arUrl.includes('127.0.0.1')

  return (
    <div className="p-8 max-w-2xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-gallery-text">QR Code & Link</h1>
        <p className="text-gallery-muted text-sm mt-1">Teile den AR-Viewer mit deinen Besuchern</p>
      </div>

      {/* URL Override — shown when localhost detected */}
      {isLocalhost && (
        <div className="mb-6 bg-amber-900/20 border border-amber-900/40 rounded-xl p-4 space-y-3">
          <div className="flex items-start gap-3">
            <svg className="w-4 h-4 text-amber-400 mt-0.5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
            </svg>
            <div>
              <p className="text-amber-400 text-sm font-medium">Localhost erkannt</p>
              <p className="text-amber-400/70 text-xs mt-0.5">
                Der QR Code zeigt gerade auf <code className="bg-amber-900/30 px-1 rounded">localhost</code> — das Handy kann diese Adresse nicht erreichen.
              </p>
            </div>
          </div>
          <div>
            <p className="label text-amber-400/70">Netlify URL eintragen (nach dem Deploy):</p>
            <input
              className="input text-sm"
              placeholder="https://deine-app.netlify.app"
              value={customUrl}
              onChange={e => setCustomUrl(e.target.value)}
            />
            <p className="text-xs text-amber-400/50 mt-1.5">
              Oder: Starte den Server mit <code className="bg-amber-900/30 px-1 rounded">npm run dev -- --host</code> und trage die Netzwerk-IP ein (z.B. http://192.168.1.42:3000)
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-6">
        {/* QR Code */}
        <div className="card flex flex-col items-center gap-5">
          <div className="bg-white p-4 rounded-xl">
            <QRCodeSVG
              id="ar-qr-code"
              value={arUrl}
              size={180}
              level="H"
              includeMargin={false}
            />
          </div>
          <div className="text-center">
            <p className="text-sm font-medium text-gallery-text">AR Gallery QR Code</p>
            <p className="text-xs text-gallery-muted mt-1">Für alle Besucher — kein Login nötig</p>
          </div>
          <button onClick={handleDownloadQR} className="btn-secondary w-full flex items-center justify-center gap-2 text-sm">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            QR als PNG laden
          </button>
        </div>

        {/* Link */}
        <div className="card flex flex-col gap-5">
          <div>
            <p className="label">AR-Viewer Link</p>
            <div className="flex gap-2 mt-1">
              <div className="input text-xs font-mono truncate py-2 flex-1 text-gallery-muted select-all">
                {arUrl}
              </div>
            </div>
          </div>

          <button
            onClick={handleCopy}
            className={`btn-primary flex items-center justify-center gap-2 text-sm transition-all ${copied ? 'bg-green-600' : ''}`}
          >
            {copied ? (
              <>
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                </svg>
                Kopiert!
              </>
            ) : (
              <>
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                    d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                </svg>
                Link kopieren
              </>
            )}
          </button>

          <div className="border-t border-gallery-border pt-4 space-y-3">
            <p className="text-xs font-medium text-gallery-muted uppercase tracking-wider">Hinweise</p>
            <ul className="space-y-2 text-xs text-gallery-muted">
              <li className="flex gap-2">
                <span className="text-gallery-accent">→</span>
                Funktioniert auf allen modernen Smartphones
              </li>
              <li className="flex gap-2">
                <span className="text-gallery-accent">→</span>
                HTTPS erforderlich für Kamera-Zugriff
              </li>
              <li className="flex gap-2">
                <span className="text-gallery-accent">→</span>
                Kein App-Download nötig
              </li>
              <li className="flex gap-2">
                <span className="text-gallery-accent">→</span>
                Alle aktiven Marker werden geladen
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Instructions for print */}
      <div className="mt-6 card">
        <p className="text-sm font-medium text-gallery-text mb-3">Für den Druck</p>
        <p className="text-xs text-gallery-muted leading-relaxed">
          Lade den QR Code als PNG herunter und drucke ihn aus oder platziere ihn digital neben deinen Bildern.
          Besucher scannen den Code, öffnen die Kamera im Browser und halten sie auf ein Bild — das AR-Video erscheint automatisch.
        </p>
      </div>
    </div>
  )
}
