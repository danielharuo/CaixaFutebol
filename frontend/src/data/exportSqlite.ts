import initSqlJs from 'sql.js';
import wasmUrl from 'sql.js/dist/sql-wasm.wasm?url';
import { Capacitor } from '@capacitor/core';
import { loadDb, parseStoredDate, type LocalDatabase } from './localStore';

function toMs(value: string | number | Date | null | undefined): number | null {
  if (value == null || value === '') return null;
  const t = parseStoredDate(value).getTime();
  return Number.isNaN(t) ? null : t;
}

function fileName(): string {
  return `caixa-futebol-${new Date().toISOString().slice(0, 10)}.db`;
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export async function buildSqliteFromLocal(db: LocalDatabase = loadDb()): Promise<Uint8Array> {
  const SQL = await initSqlJs({ locateFile: () => wasmUrl });
  const sqlite = new SQL.Database();

  sqlite.run(`
    CREATE TABLE atletas (
      id INTEGER PRIMARY KEY NOT NULL,
      nome TEXT NOT NULL,
      ativo INTEGER NOT NULL DEFAULT 1,
      mensalidade REAL NOT NULL DEFAULT 0,
      createdAt DATETIME NOT NULL,
      updatedAt DATETIME NOT NULL
    );
    CREATE TABLE pagamentos (
      id INTEGER PRIMARY KEY NOT NULL,
      atletaId INTEGER,
      tipo TEXT NOT NULL,
      valor REAL NOT NULL,
      mesReferencia TEXT NOT NULL,
      nomePessoa TEXT,
      observacao TEXT,
      createdAt DATETIME NOT NULL
    );
    CREATE TABLE saidas (
      id INTEGER PRIMARY KEY NOT NULL,
      descricao TEXT NOT NULL,
      valor REAL NOT NULL,
      categoria TEXT NOT NULL DEFAULT 'outros',
      observacao TEXT,
      createdAt DATETIME NOT NULL
    );
    CREATE TABLE movimentacoes_caixa (
      id INTEGER PRIMARY KEY NOT NULL,
      tipo TEXT NOT NULL,
      valor REAL NOT NULL,
      categoria TEXT NOT NULL,
      descricao TEXT NOT NULL,
      data DATETIME NOT NULL,
      createdAt DATETIME NOT NULL,
      pagamentoId INTEGER,
      saidaId INTEGER
    );
  `);

  const insert = (sql: string, params: Array<string | number | null>) => {
    sqlite.run(sql, params);
  };

  for (const a of db.atletas) {
    insert(
      'INSERT INTO atletas (id, nome, ativo, mensalidade, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?)',
      [a.id, a.nome, a.ativo ? 1 : 0, a.mensalidade, toMs(a.createdAt), toMs(a.updatedAt)],
    );
  }
  for (const p of db.pagamentos) {
    insert(
      'INSERT INTO pagamentos (id, atletaId, tipo, valor, mesReferencia, nomePessoa, observacao, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [p.id, p.atletaId, p.tipo, p.valor, p.mesReferencia, p.nomePessoa, p.observacao, toMs(p.createdAt)],
    );
  }
  for (const s of db.saidas) {
    insert(
      'INSERT INTO saidas (id, descricao, valor, categoria, observacao, createdAt) VALUES (?, ?, ?, ?, ?, ?)',
      [s.id, s.descricao, s.valor, s.categoria, s.observacao, toMs(s.createdAt)],
    );
  }
  for (const m of db.movimentacoes) {
    insert(
      'INSERT INTO movimentacoes_caixa (id, tipo, valor, categoria, descricao, data, createdAt, pagamentoId, saidaId) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [m.id, m.tipo, m.valor, m.categoria, m.descricao, toMs(m.data), toMs(m.createdAt), m.pagamentoId, m.saidaId],
    );
  }

  const bytes = sqlite.export();
  sqlite.close();
  return bytes;
}

async function shareOnNative(bytes: Uint8Array, nome: string): Promise<void> {
  const { Filesystem, Directory } = await import('@capacitor/filesystem');
  const { Share } = await import('@capacitor/share');
  await Filesystem.writeFile({
    path: nome,
    data: uint8ToBase64(bytes),
    directory: Directory.Cache,
  });
  const { uri } = await Filesystem.getUri({
    path: nome,
    directory: Directory.Cache,
  });
  await Share.share({
    title: 'Caixa do Futebol',
    text: 'Backup SQLite',
    files: [uri],
    dialogTitle: 'Exportar banco SQLite',
  });
}

function downloadInBrowser(bytes: Uint8Array, nome: string): void {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy.buffer], { type: 'application/vnd.sqlite3' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = nome;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function exportarArquivoSqlite(bytes: Uint8Array): Promise<void> {
  const nome = fileName();
  if (Capacitor.isNativePlatform()) {
    await shareOnNative(bytes, nome);
    return;
  }
  downloadInBrowser(bytes, nome);
}
