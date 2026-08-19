import { dateFromYmd, loadDb, nextId, parseStoredDate, saveDb, type LocalDatabase, type MovimentacaoRow } from './localStore';

export class LocalApiError extends Error {
  response: { data: { error: string }; status: number };

  constructor(message: string, status = 400) {
    super(message);
    this.response = { data: { error: message }, status };
  }
}

function parseUrl(url: string) {
  const [pathPart, queryPart] = url.split('?');
  const path = pathPart.replace(/^\/+/, '');
  const query = new URLSearchParams(queryPart || '');
  return { path, query, segments: path.split('/').filter(Boolean) };
}

function descricaoPagamento(
  tipo: string,
  nomeAtleta: string | null,
  nomePessoa: string | undefined,
  mesReferencia: string,
  observacao?: string,
) {
  if (tipo === 'mensalidade') {
    return nomeAtleta
      ? `Mensalidade - ${nomeAtleta} - ${mesReferencia}`
      : `Mensalidade - ${mesReferencia}`;
  }
  if (tipo === 'churrasco') {
    if (nomeAtleta) return `Arrecadação de Churrasco - ${nomeAtleta}`;
    if (nomePessoa) return `Arrecadação de Churrasco - ${nomePessoa}`;
    return 'Arrecadação de Churrasco';
  }
  if (tipo === 'outros') {
    if (nomeAtleta) {
      return observacao?.trim()
        ? `Outros - ${nomeAtleta} - ${observacao.trim()}`
        : `Outros - ${nomeAtleta}`;
    }
    return observacao?.trim() ? `Outros - ${observacao.trim()}` : 'Outros';
  }
  return 'Pagamento Avulso';
}

function nomeAtleta(db: LocalDatabase, atletaId: number | null) {
  if (!atletaId) return null;
  return db.atletas.find((a) => a.id === atletaId)?.nome ?? null;
}

function withPagamentoRels(db: LocalDatabase, pagamento: LocalDatabase['pagamentos'][0]) {
  const atleta = pagamento.atletaId
    ? db.atletas.find((a) => a.id === pagamento.atletaId) ?? null
    : null;
  const mov = db.movimentacoes.find((m) => m.pagamentoId === pagamento.id);
  return {
    ...pagamento,
    atleta,
    movimentacao: mov ? { id: mov.id, data: mov.data } : null,
  };
}

function withSaidaRels(db: LocalDatabase, saida: LocalDatabase['saidas'][0]) {
  const mov = db.movimentacoes.find((m) => m.saidaId === saida.id);
  return {
    ...saida,
    movimentacao: mov ? { id: mov.id, data: mov.data } : null,
  };
}

function withMovRels(db: LocalDatabase, mov: MovimentacaoRow) {
  const pagamento = mov.pagamentoId
    ? db.pagamentos.find((p) => p.id === mov.pagamentoId) ?? null
    : null;
  const atleta = pagamento?.atletaId
    ? db.atletas.find((a) => a.id === pagamento.atletaId) ?? null
    : null;
  const saida = mov.saidaId
    ? db.saidas.find((s) => s.id === mov.saidaId) ?? null
    : null;
  return {
    ...mov,
    pagamento: pagamento ? { ...pagamento, atleta } : null,
    saida,
  };
}

function timeOf(value: string | number | Date | null | undefined): number {
  const t = parseStoredDate(value ?? '').getTime();
  return Number.isNaN(t) ? 0 : t;
}

function rangeMes(mes: string) {
  const [ano, mesNum] = mes.split('-');
  const dataInicio = new Date(parseInt(ano, 10), parseInt(mesNum, 10) - 1, 1);
  const dataFim = new Date(parseInt(ano, 10), parseInt(mesNum, 10), 0, 23, 59, 59, 999);
  return { dataInicio, dataFim };
}

function movNoMes(mov: MovimentacaoRow, mes: string) {
  const { dataInicio, dataFim } = rangeMes(mes);
  const d = parseStoredDate(mov.data);
  if (Number.isNaN(d.getTime())) return false;
  return d >= dataInicio && d <= dataFim;
}

function resumoMensal(db: LocalDatabase, mes: string) {
  const { dataInicio } = rangeMes(mes);
  const anteriores = db.movimentacoes.filter((m) => {
    const t = parseStoredDate(m.data).getTime();
    return !Number.isNaN(t) && t < dataInicio.getTime();
  });
  const saldoInicial = anteriores.reduce(
    (acc, mov) => acc + (mov.tipo === 'entrada' ? mov.valor : -mov.valor),
    0,
  );
  const movimentacoes = db.movimentacoes
    .filter((m) => movNoMes(m, mes))
    .sort((a, b) => timeOf(a.data) - timeOf(b.data))
    .map((m) => withMovRels(db, m));
  const entradas = movimentacoes.filter((m) => m.tipo === 'entrada').reduce((a, m) => a + m.valor, 0);
  const saidas = movimentacoes.filter((m) => m.tipo === 'saida').reduce((a, m) => a + m.valor, 0);
  const entradasPorCategoria: Record<string, number> = {};
  const saidasPorCategoria: Record<string, number> = {};
  for (const m of movimentacoes) {
    if (m.tipo === 'entrada') entradasPorCategoria[m.categoria] = (entradasPorCategoria[m.categoria] || 0) + m.valor;
    else saidasPorCategoria[m.categoria] = (saidasPorCategoria[m.categoria] || 0) + m.valor;
  }
  return {
    mes,
    saldoInicial,
    entradas,
    saidas,
    saldoFinal: saldoInicial + entradas - saidas,
    entradasPorCategoria,
    saidasPorCategoria,
    movimentacoes,
  };
}

async function dispatch(method: string, url: string, body?: unknown): Promise<unknown> {
  const { path, query, segments } = parseUrl(url);
  const db = loadDb();
  const payload = (body ?? {}) as Record<string, unknown>;

  if (method === 'GET' && path === 'atletas/inadimplentes') {
    const mes = query.get('mes') && /^\d{4}-\d{2}$/.test(query.get('mes')!)
      ? query.get('mes')!
      : new Date().toISOString().slice(0, 7);
    const atletasAtivos = db.atletas.filter((a) => a.ativo).sort((a, b) => a.nome.localeCompare(b.nome));
    const inadimplentes = atletasAtivos
      .filter((atleta) => {
        if (atleta.mensalidade === 0) return false;
        return !db.pagamentos.some(
          (p) => p.atletaId === atleta.id && p.mesReferencia === mes && p.tipo === 'mensalidade',
        );
      })
      .map((atleta) => ({
        id: atleta.id,
        nome: atleta.nome,
        mensalidade: atleta.mensalidade,
        totalDevido: atleta.mensalidade,
      }));
    return {
      mes,
      inadimplentes,
      totalInadimplentes: inadimplentes.length,
      totalDevido: inadimplentes.reduce((a, x) => a + x.totalDevido, 0),
      totalAtletasAtivos: atletasAtivos.length,
    };
  }

  if (method === 'GET' && path === 'atletas') {
    const ativo = query.get('ativo');
    let list = [...db.atletas];
    if (ativo !== null) list = list.filter((a) => a.ativo === (ativo === 'true'));
    return list.sort((a, b) => a.nome.localeCompare(b.nome));
  }

  if (method === 'POST' && path === 'atletas') {
    const now = new Date().toISOString();
    const atleta = {
      id: nextId(db, 'atleta'),
      nome: String(payload.nome || ''),
      mensalidade: Number(payload.mensalidade || 0),
      ativo: payload.ativo !== false,
      createdAt: now,
      updatedAt: now,
    };
    if (!atleta.nome) throw new LocalApiError('Nome é obrigatório');
    db.atletas.push(atleta);
    saveDb(db);
    return atleta;
  }

  if (segments[0] === 'atletas' && segments[1] && method === 'PUT') {
    const id = Number(segments[1]);
    const atleta = db.atletas.find((a) => a.id === id);
    if (!atleta) throw new LocalApiError('Atleta não encontrado', 404);
    if (payload.nome !== undefined) atleta.nome = String(payload.nome);
    if (payload.mensalidade !== undefined) atleta.mensalidade = Number(payload.mensalidade);
    if (payload.ativo !== undefined) atleta.ativo = Boolean(payload.ativo);
    atleta.updatedAt = new Date().toISOString();
    saveDb(db);
    return atleta;
  }

  if (segments[0] === 'atletas' && segments[2] === 'desativar' && method === 'PATCH') {
    const atleta = db.atletas.find((a) => a.id === Number(segments[1]));
    if (!atleta) throw new LocalApiError('Atleta não encontrado', 404);
    atleta.ativo = false;
    atleta.updatedAt = new Date().toISOString();
    saveDb(db);
    return atleta;
  }

  if (segments[0] === 'atletas' && segments[2] === 'ativar' && method === 'PATCH') {
    const atleta = db.atletas.find((a) => a.id === Number(segments[1]));
    if (!atleta) throw new LocalApiError('Atleta não encontrado', 404);
    atleta.ativo = true;
    atleta.updatedAt = new Date().toISOString();
    saveDb(db);
    return atleta;
  }

  if (method === 'GET' && path === 'pagamentos') {
    return db.pagamentos
      .map((p) => withPagamentoRels(db, p))
      .sort((a, b) => {
        const da = timeOf(a.movimentacao?.data || a.createdAt);
        const db_ = timeOf(b.movimentacao?.data || b.createdAt);
        return db_ - da;
      });
  }

  if (method === 'POST' && path === 'pagamentos') {
    const atletaId = payload.atletaId == null ? null : Number(payload.atletaId);
    const tipo = String(payload.tipo);
    const atleta = atletaId ? db.atletas.find((a) => a.id === atletaId) : undefined;
    if (tipo === 'mensalidade') {
      if (!atletaId) throw new LocalApiError('Atleta é obrigatório para mensalidade');
      if (!atleta) throw new LocalApiError('Atleta não encontrado', 404);
      if (!atleta.ativo) throw new LocalApiError('Atleta está inativo');
    }
    const now = new Date().toISOString();
    const pagamento = {
      id: nextId(db, 'pagamento'),
      atletaId,
      tipo,
      valor: Number(payload.valor),
      mesReferencia: String(payload.mesReferencia),
      nomePessoa: payload.nomePessoa ? String(payload.nomePessoa) : null,
      observacao: payload.observacao ? String(payload.observacao) : null,
      createdAt: now,
    };
    db.pagamentos.push(pagamento);
    db.movimentacoes.push({
      id: nextId(db, 'movimentacao'),
      tipo: 'entrada',
      valor: pagamento.valor,
      categoria: tipo,
      descricao: descricaoPagamento(
        tipo,
        nomeAtleta(db, atletaId),
        pagamento.nomePessoa || undefined,
        pagamento.mesReferencia,
        pagamento.observacao || undefined,
      ),
      data: dateFromYmd(payload.data ? String(payload.data) : undefined).toISOString(),
      createdAt: now,
      pagamentoId: pagamento.id,
      saidaId: null,
    });
    saveDb(db);
    return pagamento;
  }

  if (segments[0] === 'pagamentos' && segments[1] && method === 'PUT') {
    const id = Number(segments[1]);
    const pagamento = db.pagamentos.find((p) => p.id === id);
    if (!pagamento) throw new LocalApiError('Pagamento não encontrado', 404);
    const atletaId = payload.atletaId == null ? null : Number(payload.atletaId);
    const tipo = String(payload.tipo);
    pagamento.atletaId = atletaId;
    pagamento.tipo = tipo;
    pagamento.valor = Number(payload.valor);
    pagamento.mesReferencia = String(payload.mesReferencia);
    pagamento.nomePessoa = payload.nomePessoa ? String(payload.nomePessoa) : null;
    pagamento.observacao = payload.observacao ? String(payload.observacao) : null;
    const desc = descricaoPagamento(
      tipo,
      nomeAtleta(db, atletaId),
      pagamento.nomePessoa || undefined,
      pagamento.mesReferencia,
      pagamento.observacao || undefined,
    );
    const dataIso = payload.data
      ? dateFromYmd(String(payload.data)).toISOString()
      : undefined;
    let mov = db.movimentacoes.find((m) => m.pagamentoId === id);
    if (mov) {
      mov.valor = pagamento.valor;
      mov.categoria = tipo;
      mov.descricao = desc;
      if (dataIso) mov.data = dataIso;
    } else {
      db.movimentacoes.push({
        id: nextId(db, 'movimentacao'),
        tipo: 'entrada',
        valor: pagamento.valor,
        categoria: tipo,
        descricao: desc,
        data: dataIso || new Date().toISOString(),
        createdAt: new Date().toISOString(),
        pagamentoId: id,
        saidaId: null,
      });
    }
    saveDb(db);
    return withPagamentoRels(db, pagamento);
  }

  if (method === 'GET' && path === 'saidas') {
    return db.saidas
      .map((s) => withSaidaRels(db, s))
      .sort((a, b) => {
        const da = timeOf(a.movimentacao?.data || a.createdAt);
        const db_ = timeOf(b.movimentacao?.data || b.createdAt);
        return db_ - da;
      });
  }

  if (method === 'POST' && path === 'saidas') {
    const now = new Date().toISOString();
    const saida = {
      id: nextId(db, 'saida'),
      descricao: String(payload.descricao || ''),
      valor: Number(payload.valor),
      categoria: String(payload.categoria || 'outros'),
      observacao: payload.observacao ? String(payload.observacao) : null,
      createdAt: now,
    };
    if (!saida.descricao) throw new LocalApiError('Descrição é obrigatória');
    db.saidas.push(saida);
    db.movimentacoes.push({
      id: nextId(db, 'movimentacao'),
      tipo: 'saida',
      valor: saida.valor,
      categoria: saida.categoria,
      descricao: saida.descricao,
      data: dateFromYmd(payload.data ? String(payload.data) : undefined).toISOString(),
      createdAt: now,
      pagamentoId: null,
      saidaId: saida.id,
    });
    saveDb(db);
    return saida;
  }

  if (segments[0] === 'saidas' && segments[1] && method === 'PUT') {
    const id = Number(segments[1]);
    const saida = db.saidas.find((s) => s.id === id);
    if (!saida) throw new LocalApiError('Saída não encontrada', 404);
    saida.descricao = String(payload.descricao);
    saida.valor = Number(payload.valor);
    saida.categoria = String(payload.categoria || saida.categoria);
    saida.observacao = payload.observacao ? String(payload.observacao) : null;
    const dataIso = payload.data ? dateFromYmd(String(payload.data)).toISOString() : undefined;
    let mov = db.movimentacoes.find((m) => m.saidaId === id);
    if (mov) {
      mov.valor = saida.valor;
      mov.categoria = saida.categoria;
      mov.descricao = saida.descricao;
      if (dataIso) mov.data = dataIso;
    } else {
      db.movimentacoes.push({
        id: nextId(db, 'movimentacao'),
        tipo: 'saida',
        valor: saida.valor,
        categoria: saida.categoria,
        descricao: saida.descricao,
        data: dataIso || new Date().toISOString(),
        createdAt: new Date().toISOString(),
        pagamentoId: null,
        saidaId: id,
      });
    }
    saveDb(db);
    return saida;
  }

  if (method === 'GET' && path === 'caixa/ultimo-mes') {
    const times = db.movimentacoes
      .map((m) => parseStoredDate(m.data).getTime())
      .filter((t) => !Number.isNaN(t));
    if (times.length === 0) {
      return { mes: new Date().toISOString().slice(0, 7) };
    }
    const d = new Date(Math.max(...times));
    const mes = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    return { mes };
  }

  if (method === 'GET' && path === 'caixa/resumo') {
    const mes = query.get('mes') || '';
    if (!/^\d{4}-\d{2}$/.test(mes)) throw new LocalApiError('Parâmetro mes é obrigatório (formato: YYYY-MM)');
    return resumoMensal(db, mes);
  }

  if (method === 'POST' && path === 'caixa/ajuste-saldo-inicial') {
    const valorDiff = Number(payload.valor);
    const ordered = [...db.movimentacoes].sort(
      (a, b) => timeOf(a.data) - timeOf(b.data),
    );
    let dataAjuste: Date;
    if (payload.data) {
      dataAjuste = dateFromYmd(String(payload.data));
    } else if (ordered[0]) {
      dataAjuste = new Date(ordered[0].data);
      dataAjuste.setDate(dataAjuste.getDate() - 1);
      dataAjuste.setHours(0, 0, 0, 0);
    } else {
      dataAjuste = new Date();
      dataAjuste.setFullYear(dataAjuste.getFullYear() - 1);
      dataAjuste.setMonth(0, 1);
      dataAjuste.setHours(0, 0, 0, 0);
    }
    const tipo = valorDiff >= 0 ? 'entrada' : 'saida';
    const mov: MovimentacaoRow = {
      id: nextId(db, 'movimentacao'),
      tipo,
      valor: Math.abs(valorDiff),
      categoria: 'ajuste',
      descricao: payload.observacao ? String(payload.observacao) : 'Ajuste de Saldo Inicial',
      data: dataAjuste.toISOString(),
      createdAt: new Date().toISOString(),
      pagamentoId: null,
      saidaId: null,
    };
    db.movimentacoes.push(mov);
    saveDb(db);
    return mov;
  }

  if (method === 'GET' && path === 'movimentacoes') {
    const mes = query.get('mes') || '';
    if (!/^\d{4}-\d{2}$/.test(mes)) throw new LocalApiError('Parâmetro mes é obrigatório (formato: YYYY-MM)');
    const movimentacoes = db.movimentacoes
      .filter((m) => movNoMes(m, mes))
      .sort((a, b) => timeOf(a.data) - timeOf(b.data))
      .map((m) => withMovRels(db, m));
    const movimentacoesPorDia: Record<string, unknown[]> = {};
    for (const mov of movimentacoes) {
      const dataLocal = parseStoredDate(mov.data);
      const diaStr = `${dataLocal.getFullYear()}-${String(dataLocal.getMonth() + 1).padStart(2, '0')}-${String(dataLocal.getDate()).padStart(2, '0')}`;
      if (!movimentacoesPorDia[diaStr]) movimentacoesPorDia[diaStr] = [];
      movimentacoesPorDia[diaStr].push(mov);
    }
    return { mes, movimentacoes, movimentacoesPorDia };
  }

  if (segments[0] === 'movimentacoes' && segments[1] && method === 'PUT') {
    const id = Number(segments[1]);
    const mov = db.movimentacoes.find((m) => m.id === id);
    if (!mov) throw new LocalApiError('Movimentação não encontrada', 404);
    if (payload.valor !== undefined) mov.valor = Number(payload.valor);
    if (payload.descricao !== undefined) mov.descricao = String(payload.descricao);
    if (payload.categoria !== undefined) mov.categoria = String(payload.categoria);
    if (payload.data) mov.data = dateFromYmd(String(payload.data)).toISOString();
    if (mov.pagamentoId && payload.valor !== undefined) {
      const pag = db.pagamentos.find((p) => p.id === mov.pagamentoId);
      if (pag) pag.valor = mov.valor;
    }
    if (mov.saidaId) {
      const saida = db.saidas.find((s) => s.id === mov.saidaId);
      if (saida) {
        if (payload.valor !== undefined) saida.valor = mov.valor;
        if (payload.descricao !== undefined) saida.descricao = mov.descricao;
        if (payload.categoria !== undefined) saida.categoria = mov.categoria;
      }
    }
    saveDb(db);
    return withMovRels(db, mov);
  }

  if (method === 'GET' && path === 'relatorios/mensal') {
    const mes = query.get('mes') || '';
    if (!/^\d{4}-\d{2}$/.test(mes)) throw new LocalApiError('Parâmetro mes é obrigatório (formato: YYYY-MM)');
    const r = resumoMensal(db, mes);
    const atletasAtivos = db.atletas.filter((a) => a.ativo);
    const atletasInadimplentes = atletasAtivos
      .filter((atleta) => !db.pagamentos.some(
        (p) => p.atletaId === atleta.id && p.mesReferencia === mes && p.tipo === 'mensalidade',
      ))
      .map((atleta) => ({ id: atleta.id, nome: atleta.nome, mensalidade: atleta.mensalidade }));
    return {
      mes,
      resumo: {
        saldoInicial: r.saldoInicial,
        entradas: r.entradas,
        saidas: r.saidas,
        saldoFinal: r.saldoFinal,
      },
      entradasDetalhadas: r.movimentacoes
        .filter((m) => m.tipo === 'entrada')
        .map((m) => ({
          id: m.id,
          data: m.data,
          valor: m.valor,
          categoria: m.categoria,
          descricao: m.descricao,
          atleta: m.pagamento?.atleta?.nome || m.pagamento?.nomePessoa || null,
          tipo: m.pagamento?.tipo || null,
        })),
      saidasDetalhadas: r.movimentacoes
        .filter((m) => m.tipo === 'saida')
        .map((m) => ({
          id: m.id,
          data: m.data,
          valor: m.valor,
          categoria: m.categoria,
          descricao: m.descricao,
          observacao: m.saida?.observacao || null,
        })),
      atletasInadimplentes,
      totalAtletasAtivos: atletasAtivos.length,
      totalInadimplentes: atletasInadimplentes.length,
    };
  }

  throw new LocalApiError(`Rota não suportada no app: ${method} ${url}`, 404);
}

export const localApi = {
  get: async (url: string) => ({ data: await dispatch('GET', url) }),
  post: async (url: string, body?: unknown) => ({ data: await dispatch('POST', url, body) }),
  put: async (url: string, body?: unknown) => ({ data: await dispatch('PUT', url, body) }),
  patch: async (url: string, body?: unknown) => ({ data: await dispatch('PATCH', url, body) }),
};
