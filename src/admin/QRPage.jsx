import { useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'

export default function QRPage() {
  const [copied, setCopied] = useState(false)
  const [customUrl, setCustomUrl] = useState('')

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
    canvas.width = size; canvas.height = size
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
    <div className="p-8 max-w-3xl mx-auto">
      <div className="mb-10">
        <h1 style={{ fontSize: 26, fontWeight: 500, letterSpacing: '0.08em', textTransform: 'uppercase' }}>QR & Link</h1>
        <p style={{ fontSize: 10, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.5)', marginTop: 6 }}>
          AR-Viewer teilen
        </p>
      </div>

      {/* Localhost warning */}
      {isLocalhost && (
        <div className="card mb-6" style={{ borderColor: 'rgba(255,180,50,0.3)', background: 'rgba(255,180,50,0.08)' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
            <svg style={{ width: 16, height: 16, color: '#fbbf24', marginTop: 2, flexShrink: 0 }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
            </svg>
            <div>
              <p style={{ fontSize: 12, color: '#fbbf24', fontWeight: 500, letterSpacing: '0.06em' }}>Localhost erkannt</p>
              <p style={{ fontSize: 11, color: 'rgba(251,191,36,0.7)', marginTop: 4, lineHeight: 1.6 }}>
                QR Code zeigt auf localhost — Handy kann diese Adresse nicht erreichen.
              </p>
              <div style={{ marginTop: 12 }}>
                <label className="label" style={{ color: 'rgba(251,191,36,0.6)' }}>Vercel URL eintragen:</label>
                <input
                  className="input"
                  placeholder="https://deine-app.vercel.app"
                  value={customUrl}
                  onChange={e => setCustomUrl(e.target.value)}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-5">
        {/* QR Code */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20 }}>
          <div style={{ background: '#fff', padding: 20, borderRadius: 14 }}>
            <QRCodeSVG
              id="ar-qr-code"
              value={arUrl}
              size={180}
              level="H"
              includeMargin={false}
            />
          </div>
          <div style={{ textAlign: 'center' }}>
            <p style={{ fontSize: 12, fontWeight: 500, letterSpacing: '0.06em' }}>AR Gallery QR Code</p>
            <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.5)', marginTop: 4 }}>Für alle Besucher — kein Login nötig</p>
          </div>
          <button onClick={handleDownloadQR} className="btn-secondary" style={{ width: '100%' }}>
            <svg style={{ width: 14, height: 14 }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            QR als PNG laden
          </button>
        </div>

        {/* Link */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div>
            <label className="label">AR-Viewer Link</label>
            <div className="input" style={{ fontSize: 11, wordBreak: 'break-all', color: 'rgba(255,255,255,0.6)', cursor: 'text' }}>
              {arUrl}
            </div>
          </div>

          <button
            onClick={handleCopy}
            className="btn-primary"
            style={copied ? { background: '#7dffa0', color: '#003820' } : {}}
          >
            {copied ? (
              <>
                <svg style={{ width: 14, height: 14 }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                </svg>
                Kopiert!
              </>
            ) : 'Link kopieren'}
          </button>

          <div style={{ borderTop: '1px solid rgba(255,255,255,0.12)', paddingTop: 20 }}>
            <p style={{ fontSize: 10, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.4)', marginBottom: 12 }}>Hinweise</p>
            <ul style={{ display: 'flex', flexDirection: 'column', gap: 10, listStyle: 'none' }}>
              {['Alle modernen Smartphones', 'HTTPS für Kamera-Zugriff', 'Kein App-Download nötig', 'Alle aktiven Marker werden geladen'].map(hint => (
                <li key={hint} style={{ fontSize: 11, color: 'rgba(255,255,255,0.55)', display: 'flex', gap: 10, letterSpacing: '0.04em' }}>
                  <span style={{ color: '#fff' }}>→</span>{hint}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Print note */}
      <div className="card mt-5">
        <p style={{ fontSize: 12, fontWeight: 500, letterSpacing: '0.06em', marginBottom: 8 }}>Für den Druck</p>
        <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.55)', lineHeight: 1.7 }}>
          Lade den QR Code als PNG herunter und drucke ihn aus oder platziere ihn digital neben deinen Bildern.
          Besucher scannen den Code, öffnen die Kamera im Browser und halten sie auf ein Bild — das AR-Video erscheint automatisch.
        </p>
      </div>
    </div>
  )
}
