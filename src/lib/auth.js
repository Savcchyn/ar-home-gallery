const SESSION_KEY = 'ar_gallery_admin'
const ADMIN_PASSWORD = import.meta.env.VITE_ADMIN_PASSWORD

export function login(password) {
  if (password === ADMIN_PASSWORD) {
    sessionStorage.setItem(SESSION_KEY, 'true')
    return true
  }
  return false
}

export function logout() {
  sessionStorage.removeItem(SESSION_KEY)
}

export function isAuthenticated() {
  return sessionStorage.getItem(SESSION_KEY) === 'true'
}
