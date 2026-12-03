import { Capacitor } from '@capacitor/core';
import initSqlJs from 'sql.js';
import wasmUrl from 'sql.js/dist/sql-wasm.wasm?url';
import { saveAndShareBytes } from './exportFilePlugin';
import { loadDb, parseStoredDate, type LocalDatabase } from './localStore';
import { exportBytes, type ExportResult } from './shareFile';

function toMs(value: string | number | Date | null | undefined): number | null {
  if (value == null || value === '') return null;
  const t = parseStoredDate(value).getTime();
  return Number.isNaN(t) ? null : t;
}

/** Datas NOT NULL: nunca manda NULL para o SQLite. */
function toMsRequired(value: string | number | Date | null | undefined): number {
  return toMs(value) ?? Date.now();
}

function fileName(): string {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  return `caixa-futebol-${stamp}.db`;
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
      [
        a.id,
        a.nome || `Atleta ${a.id}`,
        a.ativo ? 1 : 0,
        Number(a.mensalidade) || 0,
        toMsRequired(a.createdAt),
        toMsRequired(a.updatedAt),
      ],
    );
  }
  for (const p of db.pagamentos) {
    insert(
      'INSERT INTO pagamentos (id, atletaId, tipo, valor, mesReferencia, nomePessoa, observacao, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [
        p.id,
        p.atletaId,
        p.tipo || 'mensalidade',
        Number(p.valor) || 0,
        p.mesReferencia || '1970-01',
        p.nomePessoa,
        p.observacao,
        toMsRequired(p.createdAt),
      ],
    );
  }
  for (const s of db.saidas) {
    insert(
      'INSERT INTO saidas (id, descricao, valor, categoria, observacao, createdAt) VALUES (?, ?, ?, ?, ?, ?)',
      [
        s.id,
        s.descricao || `Saída ${s.id}`,
        Number(s.valor) || 0,
        s.categoria || 'outros',
        s.observacao,
        toMsRequired(s.createdAt),
      ],
    );
  }
  for (const m of db.movimentacoes) {
    insert(
      'INSERT INTO movimentacoes_caixa (id, tipo, valor, categoria, descricao, data, createdAt, pagamentoId, saidaId) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [
        m.id,
        m.tipo || 'entrada',
        Number(m.valor) || 0,
        m.categoria || 'outros',
        m.descricao || `Movimentação ${m.id}`,
        toMsRequired(m.data),
        toMsRequired(m.createdAt),
        m.pagamentoId,
        m.saidaId,
      ],
    );
  }

  const bytes = sqlite.export();
  sqlite.close();
  return bytes;
}

export async function exportarArquivoSqlite(bytes: Uint8Array): Promise<ExportResult> {
  const nome = fileName();
  if (Capacitor.isNativePlatform()) {
    await saveAndShareBytes({
      bytes,
      fileName: nome,
      mimeType: 'application/vnd.sqlite3',
      dialogTitle: 'Exportar banco SQLite — escolha onde salvar',
    });
    return 'shared';
  }
  return exportBytes({
    bytes,
    fileName: nome,
    mimeType: 'application/vnd.sqlite3',
    title: 'Caixa do Futebol',
    dialogTitle: 'Exportar banco SQLite — escolha onde salvar',
  });
}
