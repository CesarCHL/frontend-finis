import LogoSecreto from './LogoSecreto'

interface NavbarProps {
  nombre: string
  oscuro: boolean
  onCambiarTema: () => void
  onSalir: () => void
  onEditarNombre?: () => void
  menuAbierto: boolean
  onAlternarMenu: () => void
}

function Navbar({ nombre, oscuro, onCambiarTema, onSalir, onEditarNombre, menuAbierto, onAlternarMenu }: NavbarProps) {
  return (
    <nav className="finis-navbar sticky top-0 z-10 flex items-center justify-between px-4 py-3">
      <div className="finis-navbar-start"><button type="button" className="finis-menu-toggle" aria-label={menuAbierto ? 'Cerrar menú' : 'Abrir menú'} aria-expanded={menuAbierto} aria-controls="menu-principal" onClick={onAlternarMenu}>☰</button><span className="finis-navbar-name finis-logo-line"><LogoSecreto />INIS</span></div>
      <div className="flex items-center gap-3 text-sm">
        {onEditarNombre && (
          <button type="button" className="finis-top-button max-w-36 truncate sm:max-w-56"
            aria-label="Mi cuenta" title="Mi cuenta" onClick={onEditarNombre}>
            Hola, {nombre || 'Mi perfil'}
          </button>
        )}
        <button
          type="button"
          onClick={onCambiarTema}
          className="finis-top-button"
        >
          {oscuro ? '☀️ Claro' : '🌙 Oscuro'}
        </button>
        <button
          type="button"
          onClick={onSalir}
          className="finis-top-button"
        >
          Salir
        </button>
      </div>
    </nav>
  )
}

export default Navbar
