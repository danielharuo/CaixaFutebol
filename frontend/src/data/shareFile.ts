import { Capacitor } from '@capacitor/core';

function downloadInBrowser(bytes: Uint8Array, fileName: string, mimeType: string): void {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy.buffer], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function isShareCancelled(error: unknown): boolean {
  const message = String((error as { message?: string })?.message || error || '').toLowerCase();
  return (
    message.includes('cancel') ||
    message.includes('dismiss') ||
    message.includes('abort') ||
    message.includes('share canceled') ||
    message.includes('aborterror')
  );
}

export type ExportResult = 'shared' | 'downloaded' | 'cancelled' | 'copied';

/**
 * Caminho mais estável no Android/Xiaomi: só texto, sem arquivo/FileProvider/jsPDF.
 */
export async function exportPlainText(options: {
  content: string;
  title?: string;
  fileName?: string;
}): Promise<ExportResult> {
  const title = options.title || options.fileName || 'Relatório';
  const content = options.content;

  if (Capacitor.isNativePlatform()) {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({ title, text: content });
        return 'shared';
      }
    } catch (error) {
      if (isShareCancelled(error)) return 'cancelled';
      console.warn('navigator.share texto falhou', error);
    }

    try {
      const { Share } = await import('@capacitor/share');
      await Share.share({
        title,
        text: content,
        dialogTitle: title,
      });
      return 'shared';
    } catch (error) {
      if (isShareCancelled(error)) return 'cancelled';
      console.warn('Capacitor Share texto falhou', error);
    }

    try {
      await navigator.clipboard.writeText(content);
      return 'copied';
    } catch {
      throw new Error('Não foi possível compartilhar nem copiar o relatório');
    }
  }

  const nome = options.fileName || 'relatorio.txt';
  downloadInBrowser(new TextEncoder().encode(content), nome, 'text/plain;charset=utf-8');
  return 'downloaded';
}

/**
 * Mantido para backup .db / CSV no desktop. No Android, prefere texto puro.
 */
export async function exportBytes(options: {
  bytes: Uint8Array;
  fileName: string;
  mimeType: string;
  title?: string;
  text?: string;
  dialogTitle?: string;
}): Promise<ExportResult> {
  const { bytes, fileName, mimeType, title } = options;

  if (!Capacitor.isNativePlatform()) {
    downloadInBrowser(bytes, fileName, mimeType);
    return 'downloaded';
  }

  // No Android evitamos arquivo binário (FileProvider derruba o app em vários Xiaomi).
  // Se for texto, compartilha como texto; senão tenta Web Share com File.
  if (mimeType.startsWith('text/')) {
    return exportPlainText({
      content: new TextDecoder().decode(bytes),
      title: title || fileName,
      fileName,
    });
  }

  try {
    if (typeof File !== 'undefined' && typeof navigator.share === 'function') {
      const copy = new Uint8Array(bytes.byteLength);
      copy.set(bytes);
      const file = new File([copy], fileName, { type: mimeType });
      const payload = { files: [file], title: title || fileName };
      if (!navigator.canShare || navigator.canShare(payload)) {
        await navigator.share(payload);
        return 'shared';
      }
    }
  } catch (error) {
    if (isShareCancelled(error)) return 'cancelled';
    console.warn('Web Share arquivo falhou', error);
  }

  // Último recurso: avisar para usar TXT/CSV
  throw new Error(
    'Neste aparelho o compartilhamento de arquivo fecha o app. Use TXT ou CSV.',
  );
}

export async function exportTextFile(options: {
  content: string;
  fileName: string;
  mimeType: string;
  title?: string;
  dialogTitle?: string;
}): Promise<ExportResult> {
  return exportPlainText({
    content: options.content,
    title: options.title || options.fileName,
    fileName: options.fileName,
  });
}

export function describeExportResult(result: ExportResult, fileName: string): string | null {
  if (result === 'cancelled') return null;
  if (result === 'copied') {
    return 'Relatório copiado para a área de transferência. Cole no WhatsApp, e-mail ou Bloco de notas.';
  }
  if (result === 'shared') {
    return `${fileName} pronto para compartilhar/salvar.`;
  }
  return `${fileName} baixado. Verifique a pasta Downloads.`;
}
