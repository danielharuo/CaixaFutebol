import { useState, useEffect, useRef } from 'react';
import { format, parse } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Capacitor } from '@capacitor/core';
import NavegacaoMes from '../components/NavegacaoMes';
import api, { isLocalApp } from '../services/api';
import { saveAndShareBytes } from '../data/exportFilePlugin';
import {
  buildRelatorioJpegFromElement,
  buildRelatorioPdfBytes,
  buildRelatorioPdfFromElement,
} from '../data/reportMedia';
import { buildSqliteFromLocal, exportarArquivoSqlite } from '../data/exportSqlite';
import { describeExportResult, exportBytes, exportPlainText, exportTextFile } from '../data/shareFile';

interface RelatorioMensal {
  mes: string;
  resumo: {
    saldoInicial: number;
    entradas: number;
    saidas: number;
    saldoFinal: number;
  };
  entradasDetalhadas: EntradaDetalhada[];
  saidasDetalhadas: SaidaDetalhada[];
  atletasInadimplentes: AtletaInadimplente[];
  totalAtletasAtivos: number;
  totalInadimplentes: number;
}

interface EntradaDetalhada {
  id: number;
  data: string;
  valor: number;
  categoria: string;
  descricao: string;
  atleta: string | null;
  tipo: string | null;
}

interface SaidaDetalhada {
  id: number;
  data: string;
  valor: number;
  categoria: string;
  descricao: string;
  observacao: string | null;
}

interface AtletaInadimplente {
  id: number;
  nome: string;
  mensalidade: number;
}

export default function Relatorios() {
  const [mesAtual, setMesAtual] = useState(format(new Date(), 'yyyy-MM'));
  const [relatorio, setRelatorio] = useState<RelatorioMensal | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exportandoPDF, setExportandoPDF] = useState(false);
  const [exportandoImagem, setExportandoImagem] = useState(false);
  const [exportandoDb, setExportandoDb] = useState(false);
  const relatorioRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    carregarRelatorio();
  }, [mesAtual]);

  const carregarRelatorio = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await api.get(`/relatorios/mensal?mes=${mesAtual}`);
      setRelatorio(response.data);
    } catch (err) {
      setError('Erro ao carregar relatório');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const formatarMoeda = (valor: number) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(valor);
  };

  const formatarCategoria = (categoria: string) => {
    const categorias: Record<string, string> = {
      'mensalidade': 'Mensalidade',
      'avulso': 'Avulso',
      'churrasco': 'Churrasco',
      'ajuste': 'Ajuste',
      'outros': 'Outros',
      'material': 'Material',
      'uniforme': 'Uniforme',
      'campo': 'Campo',
      'transport': 'Transporte',
      'goleiro_aluguel': 'Goleiro de Aluguel',
    };
    return categorias[categoria] || categoria;
  };

  const exportarCSV = async () => {
    if (!relatorio) return;

    const dataFormatada = format(parse(mesAtual + '-01', 'yyyy-MM-dd', new Date()), "MMMM 'de' yyyy", { locale: ptBR });
    const nome = `relatorio-${mesAtual}.csv`;

    let csv = `Relatório Mensal - ${dataFormatada}\n\n`;
    csv += `Resumo Financeiro\n`;
    csv += `Saldo Inicial,${formatarMoeda(relatorio.resumo.saldoInicial).replace('R$', '').trim()}\n`;
    csv += `Total Entradas,${formatarMoeda(relatorio.resumo.entradas).replace('R$', '').trim()}\n`;
    csv += `Total Saídas,${formatarMoeda(relatorio.resumo.saidas).replace('R$', '').trim()}\n`;
    csv += `Saldo Final,${formatarMoeda(relatorio.resumo.saldoFinal).replace('R$', '').trim()}\n\n`;

    csv += `Entradas Detalhadas\n`;
    csv += `Data,Descrição,Categoria,Atleta,Tipo,Valor\n`;
    relatorio.entradasDetalhadas.forEach((entrada) => {
      csv += `${format(new Date(entrada.data), 'dd/MM/yyyy')},${entrada.descricao},${formatarCategoria(entrada.categoria)},${entrada.atleta || '-'},${entrada.tipo || '-'},${formatarMoeda(entrada.valor).replace('R$', '').trim()}\n`;
    });

    csv += `\nSaídas Detalhadas\n`;
    csv += `Data,Descrição,Categoria,Observação,Valor\n`;
    relatorio.saidasDetalhadas.forEach((saida) => {
      csv += `${format(new Date(saida.data), 'dd/MM/yyyy')},${saida.descricao},${formatarCategoria(saida.categoria)},${saida.observacao || '-'},${formatarMoeda(saida.valor).replace('R$', '').trim()}\n`;
    });

    csv += `\nAtletas Inadimplentes\n`;
    csv += `Nome,Mensalidade\n`;
    relatorio.atletasInadimplentes.forEach((atleta) => {
      csv += `${atleta.nome},${formatarMoeda(atleta.mensalidade).replace('R$', '').trim()}\n`;
    });

    if (relatorio.atletasInadimplentes.length === 0) {
      csv += `Nenhum atleta inadimplente\n`;
    }

    try {
      const result = await exportTextFile({
        content: csv,
        fileName: nome,
        mimeType: 'text/csv;charset=utf-8',
        title: 'Relatório CSV',
        dialogTitle: 'Salvar relatório CSV',
      });
      const msg = describeExportResult(result, nome);
      if (msg) alert(msg);
    } catch (err) {
      console.error('Erro ao exportar CSV:', err);
      alert('Erro ao exportar CSV. Tente novamente.');
    }
  };

  const montarTextoRelatorio = () => {
    if (!relatorio) return '';
    const dataFormatada = format(
      parse(mesAtual + '-01', 'yyyy-MM-dd', new Date()),
      "MMMM 'de' yyyy",
      { locale: ptBR },
    );

    let txt = `========================================\n`;
    txt += `   RELATÓRIO MENSAL - ${dataFormatada.toUpperCase()}\n`;
    txt += `========================================\n\n`;
    txt += `RESUMO FINANCEIRO\n`;
    txt += `----------------------------------------\n`;
    txt += `Saldo Inicial:     ${formatarMoeda(relatorio.resumo.saldoInicial)}\n`;
    txt += `Total Entradas:    ${formatarMoeda(relatorio.resumo.entradas)}\n`;
    txt += `Total Saídas:      ${formatarMoeda(relatorio.resumo.saidas)}\n`;
    txt += `Saldo Final:       ${formatarMoeda(relatorio.resumo.saldoFinal)}\n\n`;

    txt += `ENTRADAS DETALHADAS (${relatorio.entradasDetalhadas.length})\n`;
    txt += `----------------------------------------\n`;
    if (relatorio.entradasDetalhadas.length === 0) {
      txt += `Nenhuma entrada registrada\n`;
    } else {
      relatorio.entradasDetalhadas.forEach((entrada) => {
        txt += `${format(new Date(entrada.data), 'dd/MM/yyyy')} - ${entrada.descricao}\n`;
        txt += `  Categoria: ${formatarCategoria(entrada.categoria)}`;
        if (entrada.atleta) txt += ` | Atleta: ${entrada.atleta}`;
        txt += ` | Valor: ${formatarMoeda(entrada.valor)}\n`;
      });
    }

    txt += `\nSAÍDAS DETALHADAS (${relatorio.saidasDetalhadas.length})\n`;
    txt += `----------------------------------------\n`;
    if (relatorio.saidasDetalhadas.length === 0) {
      txt += `Nenhuma saída registrada\n`;
    } else {
      relatorio.saidasDetalhadas.forEach((saida) => {
        txt += `${format(new Date(saida.data), 'dd/MM/yyyy')} - ${saida.descricao}\n`;
        txt += `  Categoria: ${formatarCategoria(saida.categoria)}`;
        if (saida.observacao) txt += ` | Observação: ${saida.observacao}`;
        txt += ` | Valor: ${formatarMoeda(saida.valor)}\n`;
      });
    }

    txt += `\nATLETAS INADIMPLENTES (${relatorio.totalInadimplentes}/${relatorio.totalAtletasAtivos})\n`;
    txt += `----------------------------------------\n`;
    if (relatorio.atletasInadimplentes.length === 0) {
      txt += `Nenhum atleta inadimplente\n`;
    } else {
      relatorio.atletasInadimplentes.forEach((atleta) => {
        txt += `- ${atleta.nome} - Mensalidade: ${formatarMoeda(atleta.mensalidade)}\n`;
      });
    }

    txt += `\n========================================\n`;
    txt += `Gerado em: ${format(new Date(), 'dd/MM/yyyy HH:mm:ss')}\n`;
    txt += `========================================\n`;
    return txt;
  };

  const exportarTXT = async () => {
    if (!relatorio) return;
    const nome = `relatorio-${mesAtual}.txt`;
    try {
      const result = await exportPlainText({
        content: montarTextoRelatorio(),
        title: 'Relatório TXT',
        fileName: nome,
      });
      const msg = describeExportResult(result, nome);
      if (msg) alert(msg);
    } catch (err) {
      console.error('Erro ao exportar TXT:', err);
      alert('Erro ao exportar TXT. Tente novamente.');
    }
  };

  const exportarPDF = async () => {
    if (!relatorio) return;
    try {
      setExportandoPDF(true);
      const dataFormatada = format(
        parse(mesAtual + '-01', 'yyyy-MM-dd', new Date()),
        "MMMM 'de' yyyy",
        { locale: ptBR },
      );
      const nome = `relatorio-${mesAtual}.pdf`;

      let bytes: Uint8Array;
      try {
        if (!relatorioRef.current) throw new Error('Área do relatório indisponível');
        // Captura o visual da tela (como antes), salvando via MediaStore.
        bytes = await buildRelatorioPdfFromElement(relatorioRef.current);
      } catch (captureErr) {
        console.warn('Captura visual falhou, usando PDF textual', captureErr);
        bytes = await buildRelatorioPdfBytes(relatorio, dataFormatada, formatarCategoria);
      }

      if (Capacitor.isNativePlatform()) {
        await saveAndShareBytes({
          bytes,
          fileName: nome,
          mimeType: 'application/pdf',
          dialogTitle: 'Salvar PDF',
        });
        alert(`${nome} salvo em Downloads. Escolha onde compartilhar/salvar.`);
      } else {
        const result = await exportBytes({
          bytes,
          fileName: nome,
          mimeType: 'application/pdf',
          title: 'Relatório PDF',
        });
        const msg = describeExportResult(result, nome);
        if (msg) alert(msg);
      }
    } catch (err) {
      console.error('Erro ao exportar PDF:', err);
      const detalhe = err instanceof Error && err.message ? `\n${err.message}` : '';
      alert(`Erro ao exportar PDF.${detalhe}`);
    } finally {
      setExportandoPDF(false);
    }
  };

  const exportarBancoSqlite = async () => {
    try {
      setExportandoDb(true);
      if (isLocalApp()) {
        const bytes = await buildSqliteFromLocal();
        const result = await exportarArquivoSqlite(bytes);
        const msg = describeExportResult(result, 'backup .db');
        if (msg) alert(msg);
        return;
      }
      const response = await fetch('/api/caixa/export-db');
      if (!response.ok) {
        throw new Error('Falha ao baixar o banco');
      }
      const blob = await response.blob();
      const nome = `caixa-futebol-${format(new Date(), 'yyyy-MM-dd')}.db`;
      const buffer = new Uint8Array(await blob.arrayBuffer());
      const result = await exportBytes({
        bytes: buffer,
        fileName: nome,
        mimeType: 'application/vnd.sqlite3',
        title: 'Backup SQLite',
        dialogTitle: 'Exportar banco SQLite — escolha onde salvar',
      });
      const msg = describeExportResult(result, nome);
      if (msg) alert(msg);
    } catch (err) {
      console.error('Erro ao exportar SQLite:', err);
      const detalhe = err instanceof Error && err.message ? ` (${err.message})` : '';
      alert(`Erro ao exportar o banco SQLite${detalhe}. Tente novamente.`);
    } finally {
      setExportandoDb(false);
    }
  };

  const exportarImagem = async () => {
    if (!relatorio || !relatorioRef.current) return;
    try {
      setExportandoImagem(true);
      const nome = `relatorio-${mesAtual}.jpg`;
      const bytes = await buildRelatorioJpegFromElement(relatorioRef.current);

      if (Capacitor.isNativePlatform()) {
        await saveAndShareBytes({
          bytes,
          fileName: nome,
          mimeType: 'image/jpeg',
          dialogTitle: 'Salvar imagem',
        });
        alert(`${nome} salvo em Downloads. Escolha onde compartilhar/salvar.`);
      } else {
        const result = await exportBytes({
          bytes,
          fileName: nome,
          mimeType: 'image/jpeg',
          title: 'Relatório imagem',
        });
        const msg = describeExportResult(result, nome);
        if (msg) alert(msg);
      }
    } catch (err) {
      console.error('Erro ao exportar imagem:', err);
      const detalhe = err instanceof Error && err.message ? `\n${err.message}` : '';
      alert(`Erro ao exportar imagem.${detalhe}`);
    } finally {
      setExportandoImagem(false);
    }
  };

  if (loading) {
    return (
      <div className="container">
        <p className="state">Carregando relatório...</p>
      </div>
    );
  }

  if (error || !relatorio) {
    return (
      <div className="container">
        <p className="state error">{error || 'Erro ao carregar relatório'}</p>
        <button className="btn btn-secondary" onClick={exportarBancoSqlite} disabled={exportandoDb}>
          {exportandoDb ? 'Gerando .db...' : 'Exportar SQLite (.db)'}
        </button>
      </div>
    );
  }

  const dataFormatada = format(parse(mesAtual + '-01', 'yyyy-MM-dd', new Date()), "MMMM 'de' yyyy", { locale: ptBR });

  return (
    <div className="container">
      <NavegacaoMes mesAtual={mesAtual} onMesChange={setMesAtual} />

      <div className="page-header">
        <div>
          <h2>Relatório</h2>
          <p>{dataFormatada}</p>
        </div>
        <div className="export-bar">
          <button className="btn btn-secondary" onClick={exportarCSV}>CSV</button>
          <button className="btn btn-secondary" onClick={exportarTXT}>TXT</button>
          <button className="btn btn-primary" onClick={exportarPDF} disabled={exportandoPDF}>
            {exportandoPDF ? 'Gerando PDF...' : 'PDF'}
          </button>
          <button className="btn btn-primary" onClick={exportarImagem} disabled={exportandoImagem}>
            {exportandoImagem ? 'Gerando imagem...' : 'Imagem'}
          </button>
          <button className="btn btn-secondary" onClick={exportarBancoSqlite} disabled={exportandoDb}>
            {exportandoDb ? 'Gerando .db...' : 'SQLite (.db)'}
          </button>
        </div>
      </div>

      <div ref={relatorioRef} className="report-print">
        <h2 style={{ marginTop: 0, marginBottom: '20px', textAlign: 'center' }}>
          Relatório mensal — {dataFormatada}
        </h2>
        <div className="card" style={{ marginBottom: '20px' }}>
        <h3>Resumo financeiro</h3>
        <div className="resumo-financeiro" style={{ marginTop: '15px' }}>
          <div className="resumo-item saldo-inicial">
            <h3>Saldo Inicial</h3>
            <div className="valor">{formatarMoeda(relatorio.resumo.saldoInicial)}</div>
          </div>
          <div className="resumo-item entradas">
            <h3>Total de Entradas</h3>
            <div className="valor">{formatarMoeda(relatorio.resumo.entradas)}</div>
          </div>
          <div className="resumo-item saidas">
            <h3>Total de Saídas</h3>
            <div className="valor">{formatarMoeda(relatorio.resumo.saidas)}</div>
          </div>
          <div className="resumo-item saldo-final">
            <h3>Saldo Final</h3>
            <div className="valor">{formatarMoeda(relatorio.resumo.saldoFinal)}</div>
          </div>
        </div>
      </div>

      <div className="card">
        <h3>Entradas detalhadas ({relatorio.entradasDetalhadas.length})</h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Data</th>
                <th>Descrição</th>
                <th>Categoria</th>
                <th>Atleta</th>
                <th>Tipo</th>
                <th>Valor</th>
              </tr>
            </thead>
            <tbody>
              {relatorio.entradasDetalhadas.map((entrada) => (
                <tr key={entrada.id}>
                  <td data-label="Data">{format(new Date(entrada.data), 'dd/MM/yyyy')}</td>
                  <td data-label="Descrição">{entrada.descricao}</td>
                  <td data-label="Categoria">{formatarCategoria(entrada.categoria)}</td>
                  <td data-label="Atleta">{entrada.atleta || '-'}</td>
                  <td data-label="Tipo">{entrada.tipo || '-'}</td>
                  <td data-label="Valor" className="entrada">{formatarMoeda(entrada.valor)}</td>
                </tr>
              ))}
              {relatorio.entradasDetalhadas.length === 0 && (
                <tr>
                  <td data-label="Data" colSpan={6}>Nenhuma entrada registrada neste mês</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <h3>Saídas detalhadas ({relatorio.saidasDetalhadas.length})</h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Data</th>
                <th>Descrição</th>
                <th>Categoria</th>
                <th>Observação</th>
                <th>Valor</th>
              </tr>
            </thead>
            <tbody>
              {relatorio.saidasDetalhadas.map((saida) => (
                <tr key={saida.id}>
                  <td data-label="Data">{format(new Date(saida.data), 'dd/MM/yyyy')}</td>
                  <td data-label="Descrição">{saida.descricao}</td>
                  <td data-label="Categoria">{formatarCategoria(saida.categoria)}</td>
                  <td data-label="Obs.">{saida.observacao || '-'}</td>
                  <td data-label="Valor" className="saida">{formatarMoeda(saida.valor)}</td>
                </tr>
              ))}
              {relatorio.saidasDetalhadas.length === 0 && (
                <tr>
                  <td data-label="Data" colSpan={5}>Nenhuma saída registrada neste mês</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <h3>
          Inadimplentes ({relatorio.totalInadimplentes}/{relatorio.totalAtletasAtivos})
        </h3>
        {relatorio.atletasInadimplentes.length === 0 ? (
          <p className="entrada">Nenhum atleta inadimplente. Todos os ativos estão em dia.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>Mensalidade</th>
                </tr>
              </thead>
              <tbody>
                {relatorio.atletasInadimplentes.map((atleta) => (
                  <tr key={atleta.id}>
                    <td data-label="Nome">{atleta.nome}</td>
                    <td data-label="Mensalidade">{formatarMoeda(atleta.mensalidade)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      </div>
    </div>
  );
}
