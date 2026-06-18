import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { login } from '../lib/auth'

export default function LoginPage() {
  const [password, setPassword] = useState('')
  const [error, setError] = useState(false)
  const navigate = useNavigate()

  function handleSubmit(e) {
    e.preventDefault()
    if (login(password)) {
      navigate('/admin')
    } else {
      setError(true)
      setPassword('')
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="text-center mb-10">
          <img src="/icon-white.png" alt="SVN AR Gallery"
            style={{ width: 52, height: 52, objectFit: 'contain', marginBottom: 16, opacity: 0.9 }} />
          <h1 style={{ fontSize: 18, fontWeight: 500, letterSpacing: '0.10em', textTransform: 'uppercase', color: '#fff' }}>
            SVN AR Gallery
          </h1>
          <p style={{ fontSize: 10, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.5)', marginTop: 4 }}>
            Admin-Zugang
          </p>
        </div>

        <form onSubmit={handleSubmit} className="card space-y-5">
          <div>
            <label className="label">Passwort</label>
            <input
              type="password"
              className="input"
              placeholder="••••••••"
              value={password}
              onChange={e => { setPassword(e.target.value); setError(false) }}
              autoFocus
            />
            {error && (
              <p style={{ color: '#ff9090', fontSize: 12, marginTop: 8 }}>Falsches Passwort.</p>
            )}
          </div>
          <button type="submit" className="btn-primary w-full" style={{ padding: '14px' }}>
            Anmelden
          </button>
        </form>
      </div>
    </div>
  )
}
