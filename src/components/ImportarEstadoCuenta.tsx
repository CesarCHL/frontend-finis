import { useEffect, useState, type FormEvent } from 'react'
import { gql, subirEstadoCuenta } from '../api/client'
import {
  CANCEL_STATEMENT_IMPORT,
  CONFIRM_STATEMENT_IMPORT,
  CREATE_CATEGORY,
  IGNORED_CARDS,
  IGNORE_CARD,
  RESTORE_CARD,
  STATEMENT_IMPORT,
} from '../api/operations'
import { useGql } from '../hooks/useGql'
import { BOTON, INPUT } from '../lib/estilos'
import { ETIQUETA_TIPO, formatoFecha, formatoMoneda } from '../lib/format'
import type { Categoria, TransactionType, Usuario } from '../types/finis'
import MensajeError from './MensajeError'
import Panel from './Panel'

interface Fila {
  id: string
  occurredAt: string
  description: string
  amount: string
  type: TransactionType
  cardLast4: string | null
  suggestedOwner: { id: string; name: string } | null
  suggestedCategory: { id: string; name: string } | null
  match: string
  locked: boolean
  include: boolean
  installment: { number: number; total: number } | null
  duplicateOf: { occurredAt: string; description: string } | null
}

interface Borrador {
  id: string
  status: 'PROCESSING' | 'READY' | 'FAILED' | 'CONFIRMED'
  error: string | null
  bank: string | null
  cardLast4: string | null
  periodStart: string | null
  periodEnd: string | null
  totalsMatch: boolean | null
  rows: Fila[]
}

interface TarjetaOmitida { id: string; bank: string; last4: string }
interface Decision { include?: boolean; categoryId?: string; ownerId?: string }
interface Props {
  categorias: Categoria[]
  usuario: Usuario
  alCrearCategoria: () => void
  alImportar: (resultado: { created: number; occurredAt: string; ownerId: string | undefined }) => void
}

const ERRORES: Record<string, string> = {
  UNSUPPORTED_BANK: 'Solo se admiten estados de cuenta de tarjeta de crédito BBVA.',
  PASSWORD_REQUIRED: 'El PDF está protegido. Escribe su contraseña e inténtalo de nuevo.',
  WRONG_PASSWORD: 'La contraseña del PDF no es correcta. Inténtalo de nuevo.',
  UNREADABLE: 'No se pudo leer el PDF. Usa el archivo original de BBVA.',
  PARSE_ERROR: 'No pudimos interpretar el estado de cuenta. Inténtalo de nuevo.',
  TIMEOUT: 'El lector tardó demasiado. Inténtalo de nuevo.',
}

const ETIQUETAS: Record<string, string> = {
  POSSIBLE_DUPLICATE: 'Posible duplicado',
  ALREADY_IMPORTED: 'Ya importado',
  IGNORED_CARD: 'Tarjeta omitida',
  NOT_YOURS: 'Movimiento de otro integrante',
}

const bloqueada = (fila: Fila) => fila.locked || fila.match === 'ALREADY_IMPORTED'

async function leerBorrador(id: string): Promise<Borrador> {
  const { statementImport } = await gql<{ statementImport: Borrador | null }>(STATEMENT_IMPORT, { id })
  if (!statementImport) throw new Error('No se encontró el borrador.')
  return statementImport
}

function ImportarEstadoCuenta({ categorias, usuario, alCrearCategoria, alImportar }: Props) {
  const [archivo, setArchivo] = useState<File | null>(null)
  const [password, setPassword] = useState('')
  const [id, setId] = useState<string | null>(null)
  const [borrador, setBorrador] = useState<Borrador | null>(null)
  const [decisiones, setDecisiones] = useState<Record<string, Decision>>({})
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState('')
  const [errorConsulta, setErrorConsulta] = useState('')
  const [aviso, setAviso] = useState('')
  const [reintento, setReintento] = useState(0)
  const [nuevaCategoria, setNuevaCategoria] = useState('')
  const listo = borrador?.status === 'READY'
  const omitidas = useGql<{ ignoredCards: TarjetaOmitida[] }>(IGNORED_CARDS, undefined, listo)

  useEffect(() => {
    if (!id) return
    let vigente = true
    let timer: number | undefined
    async function consultar(importId: string) {
      try {
        const data = await leerBorrador(importId)
        if (!vigente) return
        setBorrador(data)
        if (data.status === 'PROCESSING') {
          timer = window.setTimeout(() => void consultar(importId), 1500)
        }
      } catch (err) {
        if (vigente) setErrorConsulta((err as Error).message)
      }
    }
    void consultar(id)
    return () => {
      vigente = false
      window.clearTimeout(timer)
    }
  }, [id, reintento])

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (!archivo || ocupado) return
    setOcupado(true)
    setError('')
    setErrorConsulta('')
    setAviso('')
    try {
      const anterior = id
      if (anterior && borrador?.status === 'FAILED') {
        await gql(CANCEL_STATEMENT_IMPORT, { id: anterior })
        setId(null)
        setBorrador(null)
      }
      const nuevo = await subirEstadoCuenta(archivo, password)
      setPassword('')
      setDecisiones({})
      setId(nuevo)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setOcupado(false)
    }
  }

  function actualizarFila(rowId: string, cambios: Decision) {
    setDecisiones((prev) => ({ ...prev, [rowId]: { ...prev[rowId], ...cambios } }))
  }

  async function cambiarTarjeta(last4: string) {
    if (!borrador?.bank || ocupado) return
    const bank = borrador.bank
    const omitida = omitidas.data?.ignoredCards.find(
      (t) => t.bank.trim().toLowerCase() === bank.trim().toLowerCase() && t.last4 === last4,
    )
    setOcupado(true)
    setError('')
    try {
      if (omitida) await gql(RESTORE_CARD, { id: omitida.id })
      else await gql(IGNORE_CARD, { bank, last4 })
      omitidas.reload()
      const actualizado = await leerBorrador(borrador.id)
      setBorrador(actualizado)
      setDecisiones((prev) => {
        const cambios = { ...prev }
        for (const fila of actualizado.rows) {
          if ((fila.cardLast4 ?? actualizado.cardLast4) === last4 && cambios[fila.id]) {
            cambios[fila.id] = { ...cambios[fila.id], include: undefined }
          }
        }
        return cambios
      })
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setOcupado(false)
    }
  }

  const marcadas = borrador?.rows.filter((fila) => !bloqueada(fila) && (decisiones[fila.id]?.include ?? fila.include)) ?? []
  const sinCategoria = marcadas.some((fila) => {
    const decision = decisiones[fila.id]
    const cambioTitular = !!decision?.ownerId && decision.ownerId !== fila.suggestedOwner?.id
    return (fila.type === 'INCOME' || cambioTitular) &&
      !(decision?.categoryId ?? fila.suggestedCategory?.id)
  })
  const sinTitular = marcadas.some((fila) => !(decisiones[fila.id]?.ownerId ?? fila.suggestedOwner?.id))
  const faltaIngreso = marcadas.some(
    (fila) => fila.type === 'INCOME' && !(decisiones[fila.id]?.categoryId ?? fila.suggestedCategory?.id),
  )
  const puedeEnviar = !id || borrador?.status === 'FAILED'
  const tarjetas = [...new Set(
    borrador?.rows.map((fila) => fila.cardLast4 ?? borrador.cardLast4).filter((last4): last4 is string => Boolean(last4)),
  )]

  async function crearCategoriaIngreso(e: FormEvent) {
    e.preventDefault()
    setError('')
    try {
      await gql(CREATE_CATEGORY, { name: nuevaCategoria.trim(), type: 'income', isGlobal: false })
      setNuevaCategoria('')
      alCrearCategoria()
    } catch (err) {
      setError((err as Error).message)
    }
  }

  async function terminar(confirmar: boolean) {
    if (!id || ocupado) return
    setOcupado(true)
    setError('')
    try {
      if (confirmar) {
        const { confirmStatementImport: resultado } = await gql<{
          confirmStatementImport: { created: number; skipped: number }
        }>(CONFIRM_STATEMENT_IMPORT, {
          id,
          rows: marcadas.map((fila) => ({
            rowId: fila.id,
            include: true,
            ownerId: decisiones[fila.id]?.ownerId || undefined,
            categoryId: decisiones[fila.id]?.categoryId || undefined,
          })),
        })
        setAviso(`Movimientos importados: ${resultado.created}. Movimientos omitidos: ${resultado.skipped}.`)
        if (resultado.created > 0 && marcadas.length) {
          const reciente = marcadas.reduce((a, b) =>
            Date.parse(a.occurredAt) >= Date.parse(b.occurredAt) ? a : b,
          )
          alImportar({
            created: resultado.created,
            occurredAt: reciente.occurredAt,
            ownerId: decisiones[reciente.id]?.ownerId ?? reciente.suggestedOwner?.id,
          })
        }
      } else {
        await gql(CANCEL_STATEMENT_IMPORT, { id })
        setAviso('Se descartó el borrador.')
      }
      setArchivo(null)
      setPassword('')
      setBorrador(null)
      setId(null)
      setErrorConsulta('')
      setDecisiones({})
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setOcupado(false)
    }
  }

  return (
    <Panel titulo="Importar estado de cuenta">
      <div className="space-y-4">
        {error && <MensajeError mensaje={error} />}
        {aviso && <p role="status">{aviso}</p>}
        {puedeEnviar && (
          <form onSubmit={enviar} className="space-y-3">
            <p className="text-sm">PDF de tarjeta de crédito BBVA, hasta 3 MB.</p>
            <label className="block text-sm">
              Estado de cuenta (PDF)
              <input
                className={INPUT}
                type="file"
                accept=".pdf,application/pdf"
                disabled={ocupado}
                onChange={(e) => {
                  const seleccionado = e.currentTarget.files?.[0] ?? null
                  setError('')
                  if (seleccionado && seleccionado.size > 3 * 1024 * 1024) {
                    e.currentTarget.value = ''
                    setArchivo(null)
                    setError('El PDF debe pesar como máximo 3 MB.')
                  } else if (seleccionado && seleccionado.type !== 'application/pdf' &&
                    (seleccionado.type || !/\.pdf$/i.test(seleccionado.name))) {
                    e.currentTarget.value = ''
                    setArchivo(null)
                    setError('Selecciona un archivo PDF.')
                  } else {
                    setArchivo(seleccionado)
                  }
                }}
              />
            </label>
            {archivo && <p className="break-all text-sm">{archivo.name}</p>}
            <label className="block text-sm">
              Contraseña del PDF (opcional)
              <input className={INPUT} type="password" autoComplete="off" value={password}
                onChange={(e) => setPassword(e.target.value)} disabled={ocupado} />
            </label>
            {borrador?.status === 'FAILED' && (
              <MensajeError mensaje={ERRORES[borrador.error ?? ''] ?? 'No se pudo leer el estado de cuenta.'} />
            )}
            <button type="submit" className={BOTON} disabled={!archivo || ocupado}>
              {ocupado ? 'Enviando…' : 'Subir estado de cuenta'}
            </button>
          </form>
        )}
        {id && !errorConsulta && (!borrador || borrador.status === 'PROCESSING') && (
          <p role="status">Leyendo tu estado de cuenta…</p>
        )}
        {errorConsulta && <MensajeError mensaje={errorConsulta} onReintentar={() => {
          setErrorConsulta('')
          setReintento((n) => n + 1)
        }} />}
        {listo && borrador && (
          <>
            <div>
              <h3 className="font-bold">Revisa los movimientos de {borrador.bank}</h3>
              {borrador.periodStart && borrador.periodEnd && (
                <p className="text-sm">{formatoFecha(borrador.periodStart)} – {formatoFecha(borrador.periodEnd)}</p>
              )}
              {borrador.totalsMatch === false && <p role="status">Los totales no coinciden con el PDF. Puede faltar algún movimiento.</p>}
            </div>
            {omitidas.error && <MensajeError mensaje={omitidas.error} onReintentar={omitidas.reload} />}
            {tarjetas.length > 0 && (
              <ul className="flex flex-wrap gap-2" aria-label="Tarjetas del estado de cuenta">
                {tarjetas.map((last4) => {
                  const estaOmitida = omitidas.data?.ignoredCards.some(
                    (t) => t.bank.trim().toLowerCase() === borrador.bank?.trim().toLowerCase() && t.last4 === last4,
                  )
                  return (
                    <li key={last4}>
                      <button type="button" className="finis-choice" disabled={ocupado || !omitidas.data}
                        onClick={() => void cambiarTarjeta(last4)}>
                        {estaOmitida ? 'Volver a incluir' : 'Omitir tarjeta'} · •••• {last4}
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
            <ul className="space-y-2">
              {borrador.rows.map((fila) => {
                const decision = decisiones[fila.id]
                const incluye = !bloqueada(fila) && (decision?.include ?? fila.include)
                const ownerId = decision?.ownerId ?? fila.suggestedOwner?.id ?? ''
                const opciones = categorias.filter((c) =>
                  (c.isGlobal || ownerId === usuario.id) &&
                  (c.type.toLowerCase() === (fila.type === 'INCOME' ? 'income' : 'expense')
                    || fila.type === 'TRANSFER' || fila.type === 'INSTALLMENT'),
                )
                return (
                  <li key={fila.id} className="rounded-lg border border-current/10 p-3">
                    <label className="flex items-start gap-3">
                      <input type="checkbox" checked={incluye} disabled={ocupado || bloqueada(fila)}
                        onChange={(e) => actualizarFila(fila.id, { include: e.target.checked })} />
                      <span className="min-w-0 flex-1 break-words">{fila.description}</span>
                      <strong>{formatoMoneda(fila.amount)}</strong>
                    </label>
                    <p className="mt-1 text-sm">
                      {[formatoFecha(fila.occurredAt), ETIQUETA_TIPO[fila.type],
                        (fila.cardLast4 ?? borrador.cardLast4) && `•••• ${fila.cardLast4 ?? borrador.cardLast4}`,
                        fila.installment && `Mensualidad ${fila.installment.number} de ${fila.installment.total}`,
                        fila.suggestedOwner?.name, ETIQUETAS[fila.match]].filter(Boolean).join(' · ')}
                    </p>
                    {fila.match === 'POSSIBLE_DUPLICATE' && fila.duplicateOf && (
                      <p className="text-sm">
                        Se parece a: {fila.duplicateOf.description} ({formatoFecha(fila.duplicateOf.occurredAt)})
                      </p>
                    )}
                    {incluye && (
                      <div className="mt-2 grid gap-2 sm:grid-cols-2">
                        {usuario.familyRole === 'PARENT' && usuario.family && (
                          <label className="text-sm">
                            Titular
                            <select className={INPUT} value={ownerId} disabled={ocupado} onChange={(e) => {
                              const ownerId = e.target.value
                              actualizarFila(fila.id, {
                                ownerId,
                                categoryId: ownerId === fila.suggestedOwner?.id ? undefined : '',
                              })
                            }}>
                              <option value="" disabled>Elige al titular</option>
                              {usuario.family.members.filter((m) => !m.deactivatedAt).map(({ user }) => (
                                <option value={user.id} key={user.id}>{user.name}</option>
                              ))}
                            </select>
                          </label>
                        )}
                        <label className="text-sm">
                          Categoría
                          <select className={INPUT}
                            value={decision?.categoryId ?? fila.suggestedCategory?.id ?? ''}
                            disabled={ocupado}
                            onChange={(e) => actualizarFila(fila.id, { categoryId: e.target.value })}>
                            <option value="" disabled={fila.type === 'INCOME'}>
                              {(decision?.ownerId && decision.ownerId !== fila.suggestedOwner?.id) || fila.type === 'INCOME'
                                ? 'Elige una categoría'
                                : 'Usar sugerencia del estado de cuenta'}
                            </option>
                            {opciones.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                          </select>
                        </label>
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
            {faltaIngreso && (
              <form onSubmit={crearCategoriaIngreso} className="flex flex-wrap gap-2">
                <input className={`${INPUT} sm:!w-auto sm:flex-1`} aria-label="Nueva categoría de ingreso"
                  placeholder="Nueva categoría de ingreso" value={nuevaCategoria}
                  onChange={(e) => setNuevaCategoria(e.target.value)} required />
                <button type="submit" className="finis-choice">Crear categoría</button>
              </form>
            )}
            {sinCategoria && <p role="status">Elige una categoría para los ingresos y los movimientos cuyo titular cambiaste.</p>}
            {sinTitular && <p role="status">Elige el titular de cada movimiento marcado.</p>}
            <button type="button" className={BOTON} disabled={ocupado || !marcadas.length || sinCategoria || sinTitular}
              onClick={() => void terminar(true)}>
              Confirmar importación ({marcadas.length})
            </button>
          </>
        )}
        {id && borrador?.status !== 'CONFIRMED' && (
          <button type="button" className="finis-choice" disabled={ocupado} onClick={() => void terminar(false)}>
            Descartar borrador
          </button>
        )}
      </div>
    </Panel>
  )
}

export default ImportarEstadoCuenta
