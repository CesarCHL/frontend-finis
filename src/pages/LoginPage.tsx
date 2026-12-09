import { useState } from 'react'
import { gql, saveTokens, type Tokens } from '../api/client'
import { LOGIN, REGISTER } from '../api/operations'
import MensajeError from '../components/MensajeError'

interface LoginPageProps {
  onEntrar: () => void
}

function LoginPage({ onEntrar }: LoginPageProps) {
  const [registro, setRegistro] = useState(false)
  const [nombre, setNombre] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [mostrarPassword, setMostrarPassword] = useState(false)
  const [mostrarInicio, setMostrarInicio] = useState(true)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')

  async function enviar(e: React.FormEvent) {
    e.preventDefault()
    setEnviando(true)
    setError('')
    try {
      const data = registro
        ? await gql<{ register: Tokens }>(REGISTER, { name: nombre, email, password })
        : await gql<{ login: Tokens }>(LOGIN, { email, password })
      const t = 'register' in data ? data.register : data.login
      saveTokens({ accessToken: t.accessToken, refreshToken: t.refreshToken })
      onEntrar()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setEnviando(false)
    }
  }

  if (mostrarInicio) return (
    <main className="finis-landing">
      <nav className="landing-nav"><strong>FINIS</strong><button type="button" onClick={() => setMostrarInicio(false)}>Iniciar sesión</button></nav>
      <section className="landing-hero"><p className="landing-kicker">FINANZAS PERSONALES Y FAMILIARES</p><h1>Tu dinero,<br /><em>más claro.</em></h1><p>Organiza tus ingresos y gastos, y descubre cómo se mueve tu dinero.</p><button type="button" className="finis-auth-submit landing-action" onClick={() => setMostrarInicio(false)}>Comenzar →</button></section>
    </main>
  )

  return (
    <div className="finis-auth">
      <form
        onSubmit={enviar}
        className="finis-auth-card"
      >
        <h1 className="finis-auth-brand">FINIS</h1>
        <p className="finis-auth-kicker">FINANZAS PERSONALES Y FAMILIARES</p>
        <div className="finis-auth-divider" />
        <h2 className="finis-auth-title">
          {registro ? 'Crea tu cuenta' : 'Inicia sesión'}
        </h2>
        <p className="finis-auth-subtitle">{registro ? 'Comienza a organizar tus finanzas.' : 'Tu dinero, más claro.'}</p>
        {error && <MensajeError mensaje={error} />}
        {registro && (
          <input
            className="finis-auth-input"
            aria-label="Nombre"
            placeholder="Nombre"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            required
          />
        )}
        <input
          className="finis-auth-input"
          aria-label="Correo"
          type="email"
          placeholder="Correo"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <div className="auth-password"><input
          className="finis-auth-input"
          aria-label="Contraseña"
          type={mostrarPassword ? 'text' : 'password'}
          placeholder="Contraseña"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        /><button type="button" className="auth-password-toggle" aria-label={mostrarPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'} aria-pressed={mostrarPassword} onClick={() => setMostrarPassword((visible) => !visible)}>{mostrarPassword ? 'Ocultar' : 'Mostrar'}</button></div>
        <button type="submit" disabled={enviando} className="finis-auth-submit">
          {enviando ? 'Enviando...' : registro ? 'Registrarme' : 'Entrar'}
        </button>
        <button
          type="button"
          onClick={() => setRegistro((r) => !r)}
          className="finis-auth-switch"
        >
          {registro ? 'Ya tengo cuenta' : 'Crear una cuenta'}
        </button>
      </form>
    </div>
  )
}

export default LoginPage
