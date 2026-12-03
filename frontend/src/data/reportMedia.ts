import { Capacitor } from '@capacitor/core';
import { format } from 'date-fns';

export interface RelatorioExportavel {
  resumo: {
    saldoInicial: number;
    entradas: number;
    saidas: number;
    saldoFinal: number;
  };
  entradasDetalhadas: Array<{
    data: string;
    descricao: string;
    categoria: string;
    atleta: string | null;
    valor: number;
  }>;
  saidasDetalhadas: Array<{
    data: string;
    descricao: string;
    categoria: string;
    observacao: string | null;
    valor: number;
  }>;
  atletasInadimplentes: Array<{ nome: string; mensalidade: number }>;
  totalAtletasAtivos: number;
  totalInadimplentes: number;
}

function moeda(valor: number) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valor);
}

function captureScale(): number {
  return Capacitor.isNativePlatform() ? 1.35 : 2;
}

async function captureReportElement(el: HTMLElement): Promise<HTMLCanvasElement> {
  const html2canvas = (await import('html2canvas')).default;
  // Evita esticar demais no mobile (OOM), mas mantém o visual da tela.
  return html2canvas(el, {
    scale: captureScale(),
    useCORS: true,
    logging: false,
    backgroundColor: '#ffffff',
    windowWidth: Math.min(Math.max(el.scrollWidth, 360), 980),
    scrollX: 0,
    scrollY: 0,
  } as never);
}

function canvasToJpegDataUrl(canvas: HTMLCanvasElement, quality = 0.82): string {
  return canvas.toDataURL('image/jpeg', quality);
}

async function canvasToJpegBytes(canvas: HTMLCanvasElement, quality = 0.85): Promise<Uint8Array> {
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((b) => resolve(b), 'image/jpeg', quality);
  });
  if (!blob) throw new Error('Falha ao gerar JPEG');
  return new Uint8Array(await blob.arrayBuffer());
}

/** PDF com o visual da tela (html2canvas + JPEG nas páginas). */
export async function buildRelatorioPdfFromElement(el: HTMLElement): Promise<Uint8Array> {
  const { default: jsPDF } = await import('jspdf');
  const canvas = await captureReportElement(el);

  const margin = 10;
  const pdfWidth = 210;
  const pdfHeight = 297;
  const contentWidth = pdfWidth - margin * 2;
  const contentHeight = pdfHeight - margin * 2;
  const imgWidth = contentWidth;
  const imgHeight = (canvas.height * imgWidth) / canvas.width;

  const pdf = new jsPDF('p', 'mm', 'a4');

  if (imgHeight <= contentHeight) {
    pdf.addImage(canvasToJpegDataUrl(canvas, 0.84), 'JPEG', margin, margin, imgWidth, imgHeight);
  } else {
    let yMm = 0;
    let page = 0;
    while (yMm < imgHeight) {
      if (page > 0) pdf.addPage();

      const sliceHeightMm = Math.min(contentHeight, imgHeight - yMm);
      const sourceY = (yMm / imgHeight) * canvas.height;
      const sourceHeight = (sliceHeightMm / imgHeight) * canvas.height;

      const pageCanvas = document.createElement('canvas');
      pageCanvas.width = canvas.width;
      pageCanvas.height = Math.max(1, Math.ceil(sourceHeight));
      const ctx = pageCanvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
        ctx.drawImage(
          canvas,
          0,
          sourceY,
          canvas.width,
          sourceHeight,
          0,
          0,
          canvas.width,
          sourceHeight,
        );
        pdf.addImage(
          canvasToJpegDataUrl(pageCanvas, 0.84),
          'JPEG',
          margin,
          margin,
          imgWidth,
          sliceHeightMm,
        );
      }

      yMm += contentHeight;
      page += 1;
      // Libera fatia o quanto antes
      pageCanvas.width = 1;
      pageCanvas.height = 1;
    }
  }

  // Libera canvas principal
  canvas.width = 1;
  canvas.height = 1;

  return new Uint8Array(pdf.output('arraybuffer'));
}

/** Imagem com o visual da tela. */
export async function buildRelatorioJpegFromElement(el: HTMLElement): Promise<Uint8Array> {
  const canvas = await captureReportElement(el);

  // Se ficar enorme, reduz proporcionalmente para caber na memória/arquivo.
  const maxEdge = Capacitor.isNativePlatform() ? 2200 : 3200;
  const longest = Math.max(canvas.width, canvas.height);
  if (longest > maxEdge) {
    const ratio = maxEdge / longest;
    const scaled = document.createElement('canvas');
    scaled.width = Math.max(1, Math.round(canvas.width * ratio));
    scaled.height = Math.max(1, Math.round(canvas.height * ratio));
    const ctx = scaled.getContext('2d');
    if (!ctx) throw new Error('Canvas indisponível');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, scaled.width, scaled.height);
    ctx.drawImage(canvas, 0, 0, scaled.width, scaled.height);
    canvas.width = 1;
    canvas.height = 1;
    const bytes = await canvasToJpegBytes(scaled, 0.84);
    scaled.width = 1;
    scaled.height = 1;
    return bytes;
  }

  const bytes = await canvasToJpegBytes(canvas, 0.86);
  canvas.width = 1;
  canvas.height = 1;
  return bytes;
}

/** Fallback textual elegante (se a captura falhar). */
export async function buildRelatorioPdfBytes(
  relatorio: RelatorioExportavel,
  tituloMes: string,
  formatarCategoria: (c: string) => string,
): Promise<Uint8Array> {
  const { default: jsPDF } = await import('jspdf');
  const pdf = new jsPDF('p', 'mm', 'a4');
  const margin = 14;
  const maxWidth = 210 - margin * 2;
  let y = margin;

  const ensureSpace = (needed = 8) => {
    if (y + needed > 297 - margin) {
      pdf.addPage();
      y = margin;
    }
  };

  const writeLine = (text: string, size = 10, gap = 5) => {
    pdf.setFontSize(size);
    const lines = pdf.splitTextToSize(text, maxWidth) as string[];
    for (const line of lines) {
      ensureSpace(gap + 1);
      pdf.text(line, margin, y);
      y += gap;
    }
  };

  writeLine(`Relatório mensal — ${tituloMes}`, 14, 7);
  y += 2;
  writeLine('Resumo financeiro', 12, 6);
  writeLine(`Saldo inicial: ${moeda(relatorio.resumo.saldoInicial)}`);
  writeLine(`Total entradas: ${moeda(relatorio.resumo.entradas)}`);
  writeLine(`Total saídas: ${moeda(relatorio.resumo.saidas)}`);
  writeLine(`Saldo final: ${moeda(relatorio.resumo.saldoFinal)}`);
  y += 3;

  writeLine(`Entradas detalhadas (${relatorio.entradasDetalhadas.length})`, 12, 6);
  if (relatorio.entradasDetalhadas.length === 0) {
    writeLine('Nenhuma entrada registrada neste mês.');
  } else {
    for (const e of relatorio.entradasDetalhadas) {
      writeLine(
        `${format(new Date(e.data), 'dd/MM/yyyy')} | ${e.descricao} | ${formatarCategoria(e.categoria)} | ${e.atleta || '-'} | ${moeda(e.valor)}`,
        9,
        4.5,
      );
    }
  }
  y += 3;

  writeLine(`Saídas detalhadas (${relatorio.saidasDetalhadas.length})`, 12, 6);
  if (relatorio.saidasDetalhadas.length === 0) {
    writeLine('Nenhuma saída registrada neste mês.');
  } else {
    for (const s of relatorio.saidasDetalhadas) {
      writeLine(
        `${format(new Date(s.data), 'dd/MM/yyyy')} | ${s.descricao} | ${formatarCategoria(s.categoria)} | ${s.observacao || '-'} | ${moeda(s.valor)}`,
        9,
        4.5,
      );
    }
  }
  y += 3;

  writeLine(`Inadimplentes (${relatorio.totalInadimplentes}/${relatorio.totalAtletasAtivos})`, 12, 6);
  if (relatorio.atletasInadimplentes.length === 0) {
    writeLine('Nenhum atleta inadimplente.');
  } else {
    for (const a of relatorio.atletasInadimplentes) {
      writeLine(`${a.nome} — ${moeda(a.mensalidade)}`, 9, 4.5);
    }
  }

  y += 4;
  writeLine(`Gerado em ${format(new Date(), 'dd/MM/yyyy HH:mm')}`, 8, 4);
  return new Uint8Array(pdf.output('arraybuffer'));
}
