import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { login } from '../lib/auth'

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const navigate = useNavigate()

  async function handleSubmit(e) {
    e.preventDefault()
    setBusy(true)
    try {
      await login(email.trim(), password)
      navigate('/admin')
    } catch (err) {
      setError(err.message)
      setPassword('')
    } finally {
      setBusy(false)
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
            <label className="label">E-Mail</label>
            <input
              type="email"
              className="input"
              autoComplete="username"
              value={email}
              onChange={e => { setEmail(e.target.value); setError(null) }}
              required
              autoFocus
            />
          </div>
          <div>
            <label className="label">Passwort</label>
            <input
              type="password"
              className="input"
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={e => { setPassword(e.target.value); setError(null) }}
              required
            />
            {error && (
              <p style={{ color: '#ff9090', fontSize: 12, marginTop: 8 }}>{error}</p>
            )}
          </div>
          <button type="submit" className="btn-primary w-full" style={{ padding: '14px' }} disabled={busy}>
            {busy ? 'Anmelden…' : 'Anmelden'}
          </button>
        </form>
      </div>
    </div>
  )
}
