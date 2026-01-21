import { Link, useLocation } from 'react-router-dom';

export default function Navbar() {
  const location = useLocation();

  const isActive = (path: string) => {
    return location.pathname === path ? 'active' : '';
  };

  return (
    <div className="navbar">
      <div className="container">
        <h1>⚽ Caixa do Futebol - Turma das terças</h1>
        <nav>
          <Link to="/" className={isActive('/')}>
            Dashboard
          </Link>
          <Link to="/atletas" className={isActive('/atletas')}>
            Atletas
          </Link>
          <Link to="/pagamentos" className={isActive('/pagamentos')}>
            Pagamentos
          </Link>
          <Link to="/saidas" className={isActive('/saidas')}>
            Saídas
          </Link>
          <Link to="/calendario" className={isActive('/calendario')}>
            Calendário
          </Link>
          <Link to="/relatorios" className={isActive('/relatorios')}>
            Relatórios
          </Link>
        </nav>
      </div>
    </div>
  );
}
