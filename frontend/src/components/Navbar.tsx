import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';

function IconHome() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1v-9.5Z" />
    </svg>
  );
}

function IconPlus() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8v8M8 12h8" />
    </svg>
  );
}

function IconMinus() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <circle cx="12" cy="12" r="9" />
      <path d="M8 12h8" />
    </svg>
  );
}

function IconPeople() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <circle cx="9" cy="8" r="3" />
      <path d="M3.5 19a5.5 5.5 0 0 1 11 0" />
      <circle cx="17" cy="9" r="2.5" />
      <path d="M16 19a4.5 4.5 0 0 1 5 0" />
    </svg>
  );
}

function IconMore() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <circle cx="6" cy="12" r="1.5" fill="currentColor" />
      <circle cx="12" cy="12" r="1.5" fill="currentColor" />
      <circle cx="18" cy="12" r="1.5" fill="currentColor" />
    </svg>
  );
}

export default function Navbar() {
  const location = useLocation();
  const [maisAberto, setMaisAberto] = useState(false);

  const isActive = (path: string) => (location.pathname === path ? 'active' : '');
  const maisAtivo = location.pathname === '/calendario' || location.pathname === '/relatorios';

  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <strong>⚽ Caixa do Futebol</strong>
            <span>Turma das terças</span>
          </div>
          <nav className="topbar-nav" aria-label="Principal">
            <Link to="/" className={isActive('/')}>Início</Link>
            <Link to="/atletas" className={isActive('/atletas')}>Atletas</Link>
            <Link to="/pagamentos" className={isActive('/pagamentos')}>Pagamentos</Link>
            <Link to="/saidas" className={isActive('/saidas')}>Saídas</Link>
            <Link to="/calendario" className={isActive('/calendario')}>Calendário</Link>
            <Link to="/relatorios" className={isActive('/relatorios')}>Relatórios</Link>
          </nav>
        </div>
      </header>

      <nav className="bottom-nav" aria-label="Atalhos">
        <Link to="/" className={isActive('/')}>
          <IconHome />
          Início
        </Link>
        <Link to="/pagamentos" className={isActive('/pagamentos')}>
          <IconPlus />
          Entradas
        </Link>
        <Link to="/saidas" className={isActive('/saidas')}>
          <IconMinus />
          Saídas
        </Link>
        <Link to="/atletas" className={isActive('/atletas')}>
          <IconPeople />
          Time
        </Link>
        <button
          type="button"
          className={maisAtivo || maisAberto ? 'active' : ''}
          onClick={() => setMaisAberto(true)}
          aria-expanded={maisAberto}
        >
          <IconMore />
          Mais
        </button>
      </nav>

      {maisAberto && (
        <div className="sheet-backdrop" onClick={() => setMaisAberto(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Mais páginas">
            <div className="sheet-handle" />
            <Link to="/calendario" onClick={() => setMaisAberto(false)}>📅 Calendário financeiro</Link>
            <Link to="/relatorios" onClick={() => setMaisAberto(false)}>📊 Relatórios e exportação</Link>
            <button type="button" className="btn btn-secondary btn-block" onClick={() => setMaisAberto(false)}>
              Fechar
            </button>
          </div>
        </div>
      )}
    </>
  );
}
