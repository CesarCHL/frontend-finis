import { useState, type PointerEvent } from 'react'
import fotoPresupuesto from '../assets/login-presupuesto.jpg'
import LogoSecreto from '../components/LogoSecreto'
import { gql, saveTokens, type Tokens } from '../api/client'
import { LOGIN, REGISTER } from '../api/operations'
import MensajeError from '../components/MensajeError'
import RecuperarPasswordPage from './RecuperarPasswordPage'

interface LoginPageProps {
  onEntrar: () => void
}

function moverLuz(event: PointerEvent<HTMLDivElement>) {
  if (event.pointerType !== 'mouse' || !window.matchMedia(
    '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)'
  ).matches) return

  const panel = event.currentTarget
  const { left, top } = panel.getBoundingClientRect()
  panel.style.setProperty('--luz-x', `${event.clientX - left}px`)
  panel.style.setProperty('--luz-y', `${event.clientY - top}px`)
}

function LoginPage({ onEntrar }: LoginPageProps) {
  const [registro, setRegistro] = useState(false)
  const [recuperar, setRecuperar] = useState(false)
  const [nombre, setNombre] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmarPassword, setConfirmarPassword] = useState('')
  const [mostrarPassword, setMostrarPassword] = useState(false)
  const [mostrarInicio, setMostrarInicio] = useState(true)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')

  async function enviar(e: React.FormEvent) {
    e.preventDefault()
    if (registro && password !== confirmarPassword) { setError('Las contraseñas no coinciden.'); return }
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

  if (recuperar) return <RecuperarPasswordPage modo="solicitar" onVolver={() => setRecuperar(false)} />

  if (mostrarInicio) return (
    <main className="finis-landing">
      <nav className="landing-nav"><strong className="finis-logo-line"><LogoSecreto />{'INIS'.split('').map((letra, indice) => <span className="finis-brand-letter" key={indice}>{letra}</span>)}</strong><button type="button" onClick={() => setMostrarInicio(false)}>Iniciar sesión</button></nav>
      <section className="landing-hero"><p className="landing-kicker">FINANZAS PERSONALES Y FAMILIARES</p><h1>Tu dinero,<br /><em>más claro.</em></h1><p>Organiza tus ingresos y gastos, y descubre cómo se mueve tu dinero.</p><button type="button" className="finis-auth-submit landing-action" onClick={() => setMostrarInicio(false)}>Comenzar →</button></section>
    </main>
  )

  return (
    <main className="finis-auth">
      <form
        onSubmit={enviar}
        className="finis-auth-card"
      >
        <h1 className="finis-auth-brand finis-logo-line"><LogoSecreto />{'INIS'.split('').map((letra, indice) => <span className="finis-brand-letter" key={indice}>{letra}</span>)}</h1>
        <p className="finis-auth-kicker">FINANZAS PERSONALES Y FAMILIARES</p>
        <div className="finis-auth-divider" />
        <div key={registro ? 'registro' : 'login'} className="finis-auth-heading">
          <h2 className="finis-auth-title">
            {registro ? 'Crea tu cuenta' : 'Qué gusto verte'}
          </h2>
          <p className="finis-auth-subtitle">
            {registro ? 'Comienza a organizar tus finanzas.' : 'Consulta tus gastos y presupuestos del mes.'}
          </p>
        </div>
        {error && <MensajeError mensaje={error} />}
        {registro && (
          <label className="finis-auth-field finis-auth-field-name">
            Nombre
            <input
              className="finis-auth-input"
              autoComplete="name"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              required
            />
          </label>
        )}
        <label className="finis-auth-field">
          Correo
          <input
            className="finis-auth-input"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>
        <div className="finis-auth-field">
          <label htmlFor="finis-password">Contraseña</label>
          <div className="auth-password">
            <input
              id="finis-password"
              className="finis-auth-input"
              type={mostrarPassword ? 'text' : 'password'}
              autoComplete={registro ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button
              type="button"
              className="auth-password-toggle"
              aria-label={mostrarPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              aria-pressed={mostrarPassword}
              onClick={() => setMostrarPassword((visible) => !visible)}
            >
              {mostrarPassword ? 'Ocultar' : 'Mostrar'}
            </button>
          </div>
        </div>
        {registro && <label className="finis-auth-field">Confirma tu contraseña<input className="finis-auth-input" type={mostrarPassword ? 'text' : 'password'} autoComplete="new-password" value={confirmarPassword} onChange={(e) => setConfirmarPassword(e.target.value)} required /></label>}
        {!registro && <button type="button" className="finis-auth-switch" onClick={() => { setError(''); setRecuperar(true) }}>¿Olvidaste tu contraseña?</button>}
        <button type="submit" disabled={enviando} className="finis-auth-submit">
          {enviando ? 'Enviando...' : registro ? 'Registrarme' : 'Entrar'}
          {!enviando && !registro && <span className="finis-auth-arrow" aria-hidden="true">→</span>}
        </button>
        <button
          type="button"
          onClick={() => setRegistro((r) => !r)}
          className="finis-auth-switch"
        >
          {registro ? 'Ya tengo cuenta' : 'Crear una cuenta'}
        </button>
      </form>
      <div className="finis-auth-visual" aria-hidden="true" onPointerMove={moverLuz}>
        <img src={fotoPresupuesto} alt="" />
      </div>
    </main>
  )
}

export default LoginPage
