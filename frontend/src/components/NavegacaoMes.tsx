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
    const mesAnterior = subMonths(dataAtual, 1);
    onMesChange(format(mesAnterior, 'yyyy-MM'));
  };

  const handleProximoMes = () => {
    const dataAtual = parse(mesAtual + '-01', 'yyyy-MM-dd', new Date());
    const proximoMes = addMonths(dataAtual, 1);
    onMesChange(format(proximoMes, 'yyyy-MM'));
  };

  const handleMesSeletorChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const novoMes = e.target.value;
    setMesSeletor(novoMes);
    onMesChange(novoMes);
  };

  const dataFormatada = parse(mesAtual + '-01', 'yyyy-MM-dd', new Date());

  return (
    <div className="mes-navegacao">
      <button className="btn btn-secondary" onClick={handleMesAnterior}>
        ← Mês Anterior
      </button>
      <h2>
        {format(dataFormatada, "MMMM 'de' yyyy", { locale: ptBR })}
      </h2>
      <input
        type="month"
        value={mesSeletor}
        onChange={handleMesSeletorChange}
        className="form-control"
        style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ddd' }}
      />
      <button className="btn btn-secondary" onClick={handleProximoMes}>
        Próximo Mês →
      </button>
    </div>
  );
}
