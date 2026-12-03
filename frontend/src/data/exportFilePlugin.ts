import { registerPlugin } from '@capacitor/core';

export interface ExportFilePlugin {
  saveToDownloads(options: {
    data: string;
    fileName: string;
    mimeType: string;
  }): Promise<{ uri: string; fileName: string }>;

  saveAndShare(options: {
    data: string;
    fileName: string;
    mimeType: string;
    dialogTitle?: string;
  }): Promise<{ uri: string; fileName: string }>;
}

const ExportFile = registerPlugin<ExportFilePlugin>('ExportFile');

export default ExportFile;

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

/** Salva em Downloads e abre o compartilhar com URI do MediaStore (estável no Xiaomi). */
export async function saveAndShareBytes(options: {
  bytes: Uint8Array;
  fileName: string;
  mimeType: string;
  dialogTitle?: string;
}): Promise<{ uri: string; fileName: string }> {
  return ExportFile.saveAndShare({
    data: uint8ToBase64(options.bytes),
    fileName: options.fileName,
    mimeType: options.mimeType,
    dialogTitle: options.dialogTitle,
  });
}
