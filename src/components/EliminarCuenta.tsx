import { useState, type FormEvent } from 'react'
import { ApiError, gql } from '../api/client'
import { DELETE_MY_ACCOUNT, MY_DELETION_REQUEST } from '../api/operations'
import { useGql } from '../hooks/useGql'
import { BOTON, BOTON_PELIGRO, INPUT } from '../lib/estilos'
import { formatoFecha } from '../lib/format'
import MensajeError from './MensajeError'

const ESTADO: Record<string, string> = {
  PENDING: 'Esperando a que tu padre o madre lo apruebe.',
  APPROVED: 'Tu solicitud de baja fue aprobada.',
  REJECTED: 'Tu solicitud de baja fue rechazada.',
  EXPIRED: 'Tu solicitud de baja venció.',
}

/** Sección de "Mi cuenta" para pedir la baja. Un hijo necesita aprobación. */
function EliminarCuenta({ alDarseDeBaja }: { alDarseDeBaja: () => void }) {
  const solicitud = useGql<{
    myAccountDeletionRequest: { status: string; expiresAt: string } | null
  }>(MY_DELETION_REQUEST)
  const [confirmando, setConfirmando] = useState(false)
  const [password, setPassword] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')

  const actual = solicitud.data?.myAccountDeletionRequest
  const pendiente = actual?.status === 'PENDING'

  async function eliminar(e: FormEvent) {
    e.preventDefault()
    setEnviando(true)
    setError('')
    try {
      const { deleteMyAccount } = await gql<{ deleteMyAccount: { outcome: string } }>(
        DELETE_MY_ACCOUNT,
        { password },
      )
      if (deleteMyAccount.outcome === 'DEACTIVATED') {
        alDarseDeBaja()
        return
      }
      setConfirmando(false)
      solicitud.reload()
    } catch (err) {
      setError(
        (err as ApiError).code === 'BAD_USER_INPUT' ? 'Contraseña incorrecta.' : (err as Error).message,
      )
    } finally {
      setPassword('')
      setEnviando(false)
    }
  }

  return (
    <div className="mt-6 space-y-3 border-t border-current/10 pt-4 text-sm">
      <h3 className="font-bold">Eliminar mi cuenta</h3>
      <p>Tu cuenta se desactiva y tus movimientos se conservan.</p>
      {actual && (
        <p role="status">
          {ESTADO[actual.status] ?? actual.status}
          {pendiente && ` Vence el ${formatoFecha(actual.expiresAt)}.`}
        </p>
      )}
      {solicitud.error && <MensajeError mensaje={solicitud.error} onReintentar={solicitud.reload} />}
      {!confirmando ? (
        <button type="button" className={BOTON_PELIGRO} disabled={pendiente}
          onClick={() => setConfirmando(true)}>
          Quiero eliminar mi cuenta
        </button>
      ) : (
        <form onSubmit={eliminar} className="space-y-2">
          <label className="block">
            Escribe tu contraseña para confirmar
            <input className={INPUT} type="password" autoComplete="current-password" value={password}
              onChange={(e) => setPassword(e.target.value)} disabled={enviando} required />
          </label>
          {error && <MensajeError mensaje={error} />}
          <div className="flex justify-end gap-2">
            <button type="button" className="finis-choice" disabled={enviando}
              onClick={() => { setConfirmando(false); setPassword(''); setError('') }}>
              Cancelar
            </button>
            <button type="submit" className={BOTON} disabled={enviando}>
              {enviando ? 'Enviando…' : 'Eliminar mi cuenta'}
            </button>
          </div>
        </form>
      )}
    </div>
  )
}

export default EliminarCuenta
