import { useEffect, useRef, useState } from 'react'
import { rateTarget } from '../lib/markerQuality'

export default function MindFileCompiler({ imageFile, onComplete, onError }) {
  const [progress, setProgress] = useState(0)
  const [status, setStatus] = useState('Lade Compiler...')
  const ran = useRef(false)

  useEffect(() => {
    if (ran.current) return
    ran.current = true
    compile()
  }, [])

  async function compile() {
    try {
      setStatus('Lade MindAR Compiler...')
      setProgress(10)

      // mindar-image.prod.js setzt window.MINDAR.IMAGE.Compiler
      // und hat KEINE THREE.js-Abhängigkeit
      await import('mind-ar/dist/mindar-image.prod.js')

      const Compiler = window.MINDAR?.IMAGE?.Compiler
      if (!Compiler) throw new Error('Compiler nicht gefunden (window.MINDAR.IMAGE.Compiler)')

      setProgress(25)
      setStatus('Bild wird vorbereitet...')

      const imageUrl = URL.createObjectURL(imageFile)
      const img = await loadImage(imageUrl)

      setProgress(40)
      setStatus('Feature-Punkte werden extrahiert...')

      const compiler = new Compiler()

      await compiler.compileImageTargets([img], (p) => {
        setProgress(40 + Math.round(p * 50))
        setStatus(`Kompiliere... ${Math.round(p * 100)}%`)
      })

      setProgress(95)
      setStatus('Exportiere .mind-Datei...')

      const buffer = await compiler.exportData()
      const blob = new Blob([buffer])
      const quality = rateTarget(compiler.data[0])

      URL.revokeObjectURL(imageUrl)
      setProgress(100)
      setStatus('Fertig!')

      setTimeout(() => onComplete(blob, quality), 500)
    } catch (e) {
      console.error('MindAR compile error:', e)
      onError('Kompilierung fehlgeschlagen: ' + (e?.message || String(e)))
    }
  }

  return (
    <div className="card space-y-6">
      <div className="text-center">
        <div className="w-16 h-16 rounded-2xl bg-gallery-accent/10 flex items-center justify-center mx-auto mb-4">
          <svg
            className="w-8 h-8 text-gallery-accent"
            style={{ animation: progress < 100 ? 'spin 2s linear infinite' : 'none' }}
            fill="none" viewBox="0 0 24 24" stroke="currentColor"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
              d="M9 3H5a2 2 0 00-2 2v4m6-6h10a2 2 0 012 2v4M9 3v18m0 0h10a2 2 0 002-2V9M9 21H5a2 2 0 01-2-2V9m0 0h18" />
          </svg>
        </div>
        <h2 className="text-lg font-semibold text-gallery-text">.mind-Datei wird generiert</h2>
        <p className="text-sm text-gallery-muted mt-1">Das Bild wird als AR-Marker trainiert</p>
      </div>

      <div>
        <div className="flex justify-between text-xs text-gallery-muted mb-2">
          <span>{status}</span>
          <span>{progress}%</span>
        </div>
        <div className="w-full h-2 bg-gallery-bg rounded-full overflow-hidden">
          <div
            className="h-full bg-gallery-accent rounded-full transition-all duration-500"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <p className="text-xs text-gallery-muted text-center">
        Dies kann je nach Bildgröße 10–60 Sekunden dauern.
      </p>

      <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
    </div>
  )
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Bild konnte nicht geladen werden'))
    img.src = src
  })
}
