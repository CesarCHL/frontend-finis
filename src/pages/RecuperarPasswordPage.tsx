import { useState, type FormEvent } from 'react'
import LogoSecreto from '../components/LogoSecreto'
import { gql } from '../api/client'
import { REQUEST_PASSWORD_RESET, RESET_PASSWORD } from '../api/operations'
import MensajeError from '../components/MensajeError'

type Props = { modo: 'solicitar' | 'restablecer'; onVolver?: () => void }

export default function RecuperarPasswordPage({ modo, onVolver }: Props) {
  const [token] = useState(() => new URLSearchParams(window.location.search).get('token') ?? '')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmacion, setConfirmacion] = useState('')
  const [mostrar, setMostrar] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [completo, setCompleto] = useState(false)
  const [error, setError] = useState('')

  async function enviar(event: FormEvent) {
    event.preventDefault()
    setError('')
    if (modo === 'restablecer' && password !== confirmacion) { setError('Las contraseñas no coinciden.'); return }
    if (modo === 'restablecer' && new TextEncoder().encode(password).length > 72) { setError('La contraseña no debe superar 72 bytes.'); return }
    setEnviando(true)
    try {
      if (modo === 'solicitar') await gql<{ requestPasswordReset: boolean }>(REQUEST_PASSWORD_RESET, { email: email.trim() })
      else await gql<{ resetPassword: boolean }>(RESET_PASSWORD, { token, newPassword: password })
      setCompleto(true)
      setPassword(''); setConfirmacion('')
      if (modo === 'restablecer') window.history.replaceState(null, '', window.location.pathname)
    } catch (e) { setError((e as Error).message) }
    finally { setEnviando(false) }
  }

  const volver = () => { if (onVolver) onVolver(); else window.location.assign('/') }
  return <main className="finis-auth"><form className="finis-auth-card" onSubmit={enviar}>
    <h1 className="finis-auth-brand finis-logo-line"><LogoSecreto />INIS</h1><div className="finis-auth-divider" />
    <h2 className="finis-auth-title">{modo === 'solicitar' ? 'Recupera tu contraseña' : 'Nueva contraseña'}</h2>
    {completo ? <p role="status" className="finis-auth-subtitle">{modo === 'solicitar' ? 'Si existe una cuenta con ese correo, recibirás instrucciones para recuperar tu contraseña.' : 'Tu contraseña se actualizó. Ya puedes iniciar sesión.'}</p> : <>
      <p className="finis-auth-subtitle">{modo === 'solicitar' ? 'Escribe el correo que usaste para crear tu cuenta.' : 'Elige una contraseña nueva de al menos 8 caracteres.'}</p>
      {error && <MensajeError mensaje={error} />}
      {modo === 'solicitar' ? <label className="finis-auth-field">Correo<input className="finis-auth-input" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} required /></label> : <>
        {!token && <p role="alert">El enlace no contiene un código. Solicita uno nuevo.</p>}
        <label className="finis-auth-field">Nueva contraseña<input className="finis-auth-input" type={mostrar ? 'text' : 'password'} autoComplete="new-password" minLength={8} value={password} onChange={e => setPassword(e.target.value)} required /></label>
        <label className="finis-auth-field">Confirma la contraseña<input className="finis-auth-input" type={mostrar ? 'text' : 'password'} autoComplete="new-password" minLength={8} value={confirmacion} onChange={e => setConfirmacion(e.target.value)} required /></label>
        <button type="button" className="finis-auth-switch" aria-pressed={mostrar} onClick={() => setMostrar(!mostrar)}>{mostrar ? 'Ocultar contraseñas' : 'Mostrar contraseñas'}</button>
      </>}
      <button className="finis-auth-submit" type="submit" disabled={enviando || (modo === 'restablecer' && !token)}>{enviando ? 'Enviando...' : modo === 'solicitar' ? 'Enviar instrucciones' : 'Guardar contraseña'}</button>
    </>}
    <button type="button" className="finis-auth-switch" onClick={volver}>Volver al inicio de sesión</button>
  </form></main>
}
