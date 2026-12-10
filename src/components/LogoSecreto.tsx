import { useRef, useState } from 'react'
import logoFinis from '../assets/finis-f.png'
import emperador from '../assets/emperador.jpg'
import audioEmperador from '../assets/emperador-audio.mpeg?url'

function sonarImpacto() {
  const audio = new Audio(audioEmperador)
  void audio.play().catch(() => {})
  return audio
}

export default function LogoSecreto() {
  const clicks = useRef(0)
  const audio = useRef<HTMLAudioElement | null>(null)
  const [abierto, setAbierto] = useState(false)
  function tocar() {
    clicks.current += 1
    if (clicks.current >= 3) { clicks.current = 0; audio.current = sonarImpacto(); setAbierto(true) }
  }
  function cerrar() { audio.current?.pause(); audio.current = null; setAbierto(false) }
  return <>
    <button type="button" className="finis-logo-trigger" aria-label="Logo de FINIS" onClick={tocar}><img src={logoFinis} alt="" className="finis-logo" /></button>
    {abierto && <div className="finis-secret-backdrop" onClick={cerrar}><div className="finis-secret" role="dialog" aria-modal="true" aria-labelledby="finis-secret-title" onClick={e => e.stopPropagation()}>
      <div className="finis-secret-art"><img src={emperador} alt="El Emperador con armadura dorada" /></div><div className="finis-secret-content"><span className="finis-secret-ornament" aria-hidden="true">✦ ━━━━━ ✦ ━━━━━ ✦</span><h2 id="finis-secret-title" aria-label="FOR THE EMPEROR"><span className="finis-secret-heading"><img src={logoFinis} alt="" />OR THE</span><span className="finis-secret-emperor">EMPEROR</span></h2><button type="button" className="finis-secret-close" onClick={cerrar}>Cerrar</button></div>
    </div></div>}
  </>
}
