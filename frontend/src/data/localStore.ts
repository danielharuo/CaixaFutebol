import seed from './seed.json';

const STORAGE_KEY = 'caixa-fute-local-db';

export interface AtletaRow {
  id: number;
  nome: string;
  ativo: boolean;
  mensalidade: number;
  createdAt: string;
  updatedAt: string;
}

export interface PagamentoRow {
  id: number;
  atletaId: number | null;
  tipo: string;
  valor: number;
  mesReferencia: string;
  nomePessoa: string | null;
  observacao: string | null;
  createdAt: string;
}

export interface SaidaRow {
  id: number;
  descricao: string;
  valor: number;
  categoria: string;
  observacao: string | null;
  createdAt: string;
}

export interface MovimentacaoRow {
  id: number;
  tipo: 'entrada' | 'saida';
  valor: number;
  categoria: string;
  descricao: string;
  data: string;
  createdAt: string;
  pagamentoId: number | null;
  saidaId: number | null;
}

export interface LocalDatabase {
  importedSeedId?: string;
  atletas: AtletaRow[];
  pagamentos: PagamentoRow[];
  saidas: SaidaRow[];
  movimentacoes: MovimentacaoRow[];
  seq: {
    atleta: number;
    pagamento: number;
    saida: number;
    movimentacao: number;
  };
}

function emptyDb(): LocalDatabase {
  return {
    atletas: [],
    pagamentos: [],
    saidas: [],
    movimentacoes: [],
    seq: { atleta: 1, pagamento: 1, saida: 1, movimentacao: 1 },
  };
}

function fromSeed(): LocalDatabase {
  return normalizeDb({
    importedSeedId: seed.exportedAt,
    atletas: seed.atletas,
    pagamentos: seed.pagamentos,
    saidas: seed.saidas,
    movimentacoes: seed.movimentacoes as MovimentacaoRow[],
    seq: seed.seq,
  });
}

function normalizeDb(db: LocalDatabase): LocalDatabase {
  return {
    ...db,
    atletas: db.atletas.map((a) => ({
      ...a,
      createdAt: toIsoDate(a.createdAt),
      updatedAt: toIsoDate(a.updatedAt),
    })),
    pagamentos: db.pagamentos.map((p) => ({
      ...p,
      createdAt: toIsoDate(p.createdAt),
    })),
    saidas: db.saidas.map((s) => ({
      ...s,
      createdAt: toIsoDate(s.createdAt),
    })),
    movimentacoes: db.movimentacoes.map((m) => ({
      ...m,
      data: toIsoDate(m.data),
      createdAt: toIsoDate(m.createdAt),
    })),
  };
}

export function loadDb(): LocalDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    // Seed só na primeira instalação (sem dados locais).
    // Em atualização do APK, NUNCA sobrescrever o que o usuário já tem.
    if (!raw) {
      const db = fromSeed();
      saveDb(db);
      return db;
    }
    const parsed = normalizeDb({ ...emptyDb(), ...JSON.parse(raw) } as LocalDatabase);
    if (parsed.importedSeedId !== seed.exportedAt) {
      parsed.importedSeedId = seed.exportedAt;
      saveDb(parsed);
    }
    return parsed;
  } catch {
    // Se o JSON local estiver corrompido, tenta preservar o raw e só usa seed se não houver nada.
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      try {
        return normalizeDb({ ...emptyDb(), ...JSON.parse(raw) } as LocalDatabase);
      } catch {
        /* cai no seed abaixo */
      }
    }
    return fromSeed();
  }
}

export function saveDb(db: LocalDatabase): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

export function nextId(db: LocalDatabase, key: keyof LocalDatabase['seq']): number {
  const id = db.seq[key];
  db.seq[key] = id + 1;
  return id;
}

export function parseStoredDate(value: string | number | Date | null | undefined): Date {
  if (value instanceof Date) return value;
  if (value == null || value === '') return new Date(NaN);
  if (typeof value === 'number') {
    return new Date(value < 1e11 ? value * 1000 : value);
  }
  const s = String(value).trim();
  if (/^\d{13}$/.test(s)) return new Date(Number(s));
  if (/^\d{10}$/.test(s)) return new Date(Number(s) * 1000);
  if (/^\d{4}-\d{2}-\d{2} /.test(s)) return new Date(s.replace(' ', 'T'));
  return new Date(s);
}

export function toIsoDate(value: string | number | Date | null | undefined): string {
  const d = parseStoredDate(value ?? '');
  return Number.isNaN(d.getTime()) ? String(value ?? '') : d.toISOString();
}

export function dateFromYmd(ymd?: string): Date {
  if (!ymd) return new Date();
  const [ano, mes, dia] = ymd.split('-').map(Number);
  return new Date(ano, mes - 1, dia, 12, 0, 0, 0);
}
