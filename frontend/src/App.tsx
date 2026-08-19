import { BrowserRouter, HashRouter, Routes, Route } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import Navbar from './components/Navbar';
import Dashboard from './pages/Dashboard';
import Atletas from './pages/Atletas';
import Pagamentos from './pages/Pagamentos';
import Saidas from './pages/Saidas';
import Calendario from './pages/Calendario';
import Relatorios from './pages/Relatorios';

const Router = Capacitor.isNativePlatform() ? HashRouter : BrowserRouter;

function App() {
  return (
    <Router>
      <Navbar />
      <div className="app-shell">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/atletas" element={<Atletas />} />
          <Route path="/pagamentos" element={<Pagamentos />} />
          <Route path="/saidas" element={<Saidas />} />
          <Route path="/calendario" element={<Calendario />} />
          <Route path="/relatorios" element={<Relatorios />} />
        </Routes>
      </div>
    </Router>
  );
}

export default App;
