import { useState, useEffect } from 'react';
import { format, addMonths, subMonths, parse } from 'date-fns';
import { ptBR } from 'date-fns/locale';

interface NavegacaoMesProps {
  mesAtual: string; // YYYY-MM
  onMesChange: (mes: string) => void;
}

export default function NavegacaoMes({ mesAtual, onMesChange }: NavegacaoMesProps) {
  const [mesSeletor, setMesSeletor] = useState(mesAtual);

  useEffect(() => {
    setMesSeletor(mesAtual);
  }, [mesAtual]);

  const handleMesAnterior = () => {
    const dataAtual = parse(mesAtual + '-01', 'yyyy-MM-dd', new Date());
    onMesChange(format(subMonths(dataAtual, 1), 'yyyy-MM'));
  };

  const handleProximoMes = () => {
    const dataAtual = parse(mesAtual + '-01', 'yyyy-MM-dd', new Date());
    onMesChange(format(addMonths(dataAtual, 1), 'yyyy-MM'));
  };

  const handleMesSeletorChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const novoMes = e.target.value;
    setMesSeletor(novoMes);
    onMesChange(novoMes);
  };

  const dataFormatada = parse(mesAtual + '-01', 'yyyy-MM-dd', new Date());

  return (
    <div className="mes-navegacao">
      <button
        type="button"
        className="btn btn-secondary mes-nav-btn mes-nav-prev"
        onClick={handleMesAnterior}
        aria-label="Mês anterior"
      >
        ‹
      </button>
      <h2>{format(dataFormatada, "MMMM 'de' yyyy", { locale: ptBR })}</h2>
      <input
        type="month"
        value={mesSeletor}
        onChange={handleMesSeletorChange}
        className="form-control"
        aria-label="Selecionar mês"
      />
      <button
        type="button"
        className="btn btn-secondary mes-nav-btn mes-nav-next"
        onClick={handleProximoMes}
        aria-label="Próximo mês"
      >
        ›
      </button>
    </div>
  );
}
