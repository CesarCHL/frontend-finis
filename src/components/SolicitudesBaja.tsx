import { useState } from 'react'
import { ApiError, gql } from '../api/client'
import { APPROVE_DELETION, PENDING_DELETION_REQUESTS, REJECT_DELETION } from '../api/operations'
import { useGql } from '../hooks/useGql'
import { BOTON, BOTON_PELIGRO } from '../lib/estilos'
import { formatoFecha } from '../lib/format'
import MensajeError from './MensajeError'
import Panel from './Panel'
import Spinner from './Spinner'

interface Solicitud {
  id: string
  expiresAt: string
  requestedBy: { name: string; email: string }
}

/** Solicitudes de baja de los hijos; solo la ve un padre o madre. */
function SolicitudesBaja({ onCambio }: { onCambio: () => void }) {
  const solicitudes = useGql<{ pendingAccountDeletionRequests: Solicitud[] }>(PENDING_DELETION_REQUESTS)
  const [error, setError] = useState('')
  const lista = solicitudes.data?.pendingAccountDeletionRequests ?? []

  async function decidir(s: Solicitud, aprobar: boolean) {
    const pregunta = aprobar
      ? `¿Aprobar la baja de ${s.requestedBy.name}? Su cuenta se desactivará.`
      : `¿Rechazar la solicitud de ${s.requestedBy.name}?`
    if (!window.confirm(pregunta)) return
    setError('')
    try {
      await gql(aprobar ? APPROVE_DELETION : REJECT_DELETION, { requestId: s.id })
      solicitudes.reload()
      if (aprobar) onCambio()
    } catch (err) {
      setError(
        (err as ApiError).code === 'FORBIDDEN'
          ? 'Solo un padre o madre puede decidir estas solicitudes.'
          : (err as Error).message,
      )
    }
  }

  return (
    <Panel titulo="Solicitudes de baja">
      {error && <MensajeError mensaje={error} />}
      {solicitudes.loading ? (
        <Spinner />
      ) : solicitudes.error ? (
        <MensajeError mensaje={solicitudes.error} onReintentar={solicitudes.reload} />
      ) : lista.length === 0 ? (
        <p className="text-sm text-slate-500">No hay solicitudes pendientes.</p>
      ) : (
        <ul className="divide-y divide-slate-200 text-sm dark:divide-slate-700">
          {lista.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-2">
              <span>
                {s.requestedBy.name}
                <span className="block text-xs text-slate-500">
                  {s.requestedBy.email} · vence el {formatoFecha(s.expiresAt)}
                </span>
              </span>
              <span className="flex items-center gap-2">
                <button type="button" className={BOTON} onClick={() => decidir(s, true)}>
                  Aprobar
                </button>
                <button type="button" className={BOTON_PELIGRO} onClick={() => decidir(s, false)}>
                  Rechazar
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

export default SolicitudesBaja
