import { useState, type FormEvent } from 'react'
import { gql } from '../api/client'
import { UPDATE_MY_NAME } from '../api/operations'
import { BOTON, INPUT } from '../lib/estilos'
import EliminarCuenta from './EliminarCuenta'
import MensajeError from './MensajeError'
import Modal from './Modal'

interface Props {
  nombreActual: string
  alCerrar: () => void
  alGuardar: () => void
  alDarseDeBaja: () => void
}

function EditarNombre({ nombreActual, alCerrar, alGuardar, alDarseDeBaja }: Props) {
  const [nombre, setNombre] = useState(nombreActual)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const limpio = nombre.trim()
  const puedeGuardar = limpio.length > 0 && limpio.length <= 80 && limpio !== nombreActual

  async function guardar(e: FormEvent) {
    e.preventDefault()
    if (!puedeGuardar || guardando) return
    setError('')
    setGuardando(true)
    try {
      await gql(UPDATE_MY_NAME, { name: limpio })
      alGuardar()
    } catch (err) {
      setError((err as Error).message)
      setGuardando(false)
    }
  }

  return (
    <Modal titulo="Mi cuenta" onCerrar={() => { if (!guardando) alCerrar() }}>
      <form className="space-y-4" onSubmit={guardar}>
        <label className="block text-sm">
          Nombre
          <input className={INPUT} value={nombre} onChange={(e) => setNombre(e.target.value)}
            autoComplete="name" maxLength={80} required disabled={guardando} autoFocus />
        </label>
        {error && <MensajeError mensaje={error} />}
        <div className="flex justify-end gap-2">
          <button type="button" className="finis-choice" onClick={alCerrar} disabled={guardando}>Cancelar</button>
          <button type="submit" className={BOTON} disabled={!puedeGuardar || guardando}>
            {guardando ? 'Guardando…' : 'Guardar nombre'}
          </button>
        </div>
      </form>
      <EliminarCuenta alDarseDeBaja={alDarseDeBaja} />
    </Modal>
  )
}

export default EditarNombre
