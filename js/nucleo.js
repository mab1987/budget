/* Regras de cálculo. Sem tela e sem rede, para poder ser testado sozinho. */
(function (raiz) {
  'use strict';
  const N = {};
  const soma = (l, f) => N.r2(l.reduce((s, x) => s + (f ? f(x) : x), 0));
  N.r2 = x => Math.round((x + Number.EPSILON) * 100) / 100;
  N.soma = soma;

  N.mesSoma = (mes, n) => {
    const [a, m] = mes.split('-').map(Number), t = a * 12 + m - 1 + n;
    return Math.floor(t / 12) + '-' + String(t % 12 + 1).padStart(2, '0');
  };
  N.diasNoMes = mes => { const [a, m] = mes.split('-').map(Number); return new Date(a, m, 0).getDate(); };
  N.dataNoMes = (mes, dia) => mes + '-' + String(Math.min(dia, N.diasNoMes(mes))).padStart(2, '0');
  N.iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  N.norm = s => String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\(?\d+\s*\/\s*\d+\)?/g, '').replace(/\s+/g, ' ').trim();

  N.cfg = d => {
    const c = {}; d.config.forEach(x => { c[x.id] = x.valor; });
    return { fechamento: Number(c.fechamento) || 3, vencimento: Number(c.vencimento) || 10, meta: Number(c.meta_economia) || 0, confirmado: c.fechamento_confirmado === 'sim' };
  };
  // A fatura leva o nome do mês em que vence, como na planilha.
  N.fechamentoDe = (fatura, c) => N.dataNoMes(c.fechamento < c.vencimento ? fatura : N.mesSoma(fatura, -1), c.fechamento);
  // Compra feita no dia do fechamento já entra na fatura seguinte.
  N.faturaDe = (data, c) => {
    let f = data.slice(0, 7);
    while (N.fechamentoDe(f, c) <= data) f = N.mesSoma(f, 1);
    return f;
  };

  N.parcelar = (total, n) => {
    const cent = Math.round(total * 100), base = Math.trunc(cent / n), resto = cent - base * n;
    return Array.from({ length: n }, (_, i) => (base + (i === 0 ? resto : 0)) / 100);
  };

  N.valeNoMes = (f, mes) => f.ativo === 'sim' && f.inicio <= mes && (!f.fim || f.fim >= mes);
  // Contas e rendas fixas do mês atual e assinaturas da fatura aberta que ainda não viraram linha.
  N.instancias = (d, hoje) => {
    const c = N.cfg(d), mes = hoje.slice(0, 7), fat = N.faturaDe(hoje, c), men = [], lan = [];
    const tem = new Set([...d.mensal, ...d.lancamentos].map(x => x.id).concat(d.excluidos || []));
    d.fixos.forEach(f => {
      const alvo = f.tipo === 'assinatura' ? fat : mes, id = 'fx_' + f.id + '_' + alvo;
      if (!N.valeNoMes(f, alvo) || tem.has(id)) return;
      if (f.tipo === 'assinatura') lan.push({ id, data: '', fatura: alvo, descricao: f.descricao, valor: f.valor, categoria: f.categoria, forma: 'cartao', parcela: '', parcelas: '', grupo: '', origem: 'fixo', obs: '' });
      else men.push({ id, mes: alvo, tipo: f.tipo, descricao: f.descricao, valor: f.valor, categoria: f.categoria, vencimento: f.dia ? N.dataNoMes(alvo, f.dia) : '', pago: '', fixo: f.id, origem: 'fixo', obs: '' });
    });
    const ops = [];
    if (men.length) ops.push({ tabela: 'mensal', linhas: men, seNovo: true });
    if (lan.length) ops.push({ tabela: 'lancamentos', linhas: lan, seNovo: true });
    return ops;
  };

  N.mesDe = l => l.forma === 'cartao' ? l.fatura : l.data.slice(0, 7);
  N.itensDoMes = (d, mes) => d.lancamentos.filter(l => N.mesDe(l) === mes);
  // Meses futuros usam os fixos que ainda não viraram linha.
  N.previstos = (d, mes, tipo) => {
    const tem = new Set([...d.mensal, ...d.lancamentos].map(x => x.id).concat(d.excluidos || []));
    return d.fixos.filter(f => f.tipo === tipo && N.valeNoMes(f, mes) && !tem.has('fx_' + f.id + '_' + mes));
  };
  N.resumo = (d, mes, hoje) => {
    const futuro = mes >= hoje.slice(0, 7), itens = N.itensDoMes(d, mes);
    const prev = t => futuro ? soma(N.previstos(d, mes, t), x => x.valor) : 0;
    const men = d.mensal.filter(x => x.mes === mes);
    const r = {
      renda: N.r2(soma(men.filter(x => x.tipo === 'renda'), x => x.valor) + prev('renda')),
      contas: N.r2(soma(men.filter(x => x.tipo === 'conta'), x => x.valor) + prev('conta')),
      cartao: N.r2(soma(itens.filter(x => x.forma === 'cartao'), x => x.valor) + (mes >= N.faturaDe(hoje, N.cfg(d)) ? soma(N.previstos(d, mes, 'assinatura'), x => x.valor) : 0)),
      pix: soma(itens.filter(x => x.forma === 'pix'), x => x.valor)
    };
    r.gasto = N.r2(r.contas + r.cartao + r.pix);
    r.sobra = N.r2(r.renda - r.gasto);
    return r;
  };

  N.faturas = d => {
    const t = {};
    d.lancamentos.forEach(l => { if (l.forma === 'cartao') t[l.fatura] = (t[l.fatura] || 0) + l.valor; });
    return t;
  };
  N.mediaFaturas = (d, ate, n) => {
    const t = N.faturas(d), v = [];
    for (let i = 1; i <= n; i++) { const m = N.mesSoma(ate, -i); if (t[m] !== undefined) v.push(t[m]); }
    return v.length ? N.r2(soma(v) / v.length) : 0;
  };

  N.porCategoria = (d, mes) => {
    const t = {}, soma1 = (c, v) => { c = c || 'A classificar'; t[c] = N.r2((t[c] || 0) + v); };
    N.itensDoMes(d, mes).forEach(l => soma1(l.categoria, l.valor));
    d.mensal.forEach(m => { if (m.mes === mes && m.tipo === 'conta') soma1(m.categoria, m.valor); });
    return t;
  };
  N.mediasCategoria = (d, ate, n) => {
    const t = {}; let meses = 0;
    for (let i = 1; i <= n; i++) {
      const p = N.porCategoria(d, N.mesSoma(ate, -i));
      if (!Object.keys(p).length) continue;
      meses++; for (const c in p) t[c] = (t[c] || 0) + p[c];
    }
    for (const c in t) t[c] = N.r2(t[c] / meses);
    return t;
  };

  // Quanto ainda cabe na fatura aberta sem gastar mais do que entra.
  N.faturaAberta = (d, hoje) => {
    const c = N.cfg(d), mes = N.faturaDe(hoje, c), r = N.resumo(d, mes, hoje), fecha = N.fechamentoDe(mes, c);
    const dias = Math.max(1, Math.round((new Date(fecha + 'T12:00') - new Date(hoje + 'T12:00')) / 864e5));
    const livre = N.r2(r.sobra - c.meta);
    return { mes, fecha, dias, total: r.cartao, media: N.mediaFaturas(d, mes, 6), livre, porDia: livre > 0 ? N.r2(livre / dias) : 0, meta: c.meta, renda: r.renda };
  };

  // Comprometido = o que já está lançado; estimativa = o que costuma entrar além disso.
  N.projecao = (d, hoje, n) => {
    const ab = N.faturaDe(hoje, N.cfg(d)), subs = new Set(d.fixos.filter(f => f.tipo === 'assinatura').map(f => N.norm(f.descricao)));
    const varia = m => soma(d.lancamentos.filter(l => l.forma === 'cartao' && l.fatura === m && !(Number(l.parcela) > 1) && !subs.has(N.norm(l.descricao))), l => l.valor);
    const base = [];
    for (let i = 1; i <= 6; i++) { const v = varia(N.mesSoma(ab, -i)); if (v) base.push(v); }
    const media = base.length ? soma(base) / base.length : 0;
    return Array.from({ length: n }, (_, i) => {
      const mes = N.mesSoma(ab, i), r = N.resumo(d, mes, hoje), estim = N.r2(Math.max(0, media - varia(mes)));
      return { mes, renda: r.renda, comprometido: r.gasto, estimativa: estim, sobra: N.r2(r.sobra - estim) };
    });
  };

  // Cobranças que se repetem em 4 das 5 últimas faturas, uma vez por fatura, com valor parecido.
  N.recorrentes = (d, hoje) => {
    const ab = N.faturaDe(hoje, N.cfg(d)), ja = new Set(d.fixos.map(f => N.norm(f.descricao))), g = {};
    const meses = [0, 1, 2, 3, 4].map(i => N.mesSoma(ab, -i));
    d.lancamentos.forEach(l => {
      if (l.forma !== 'cartao' || l.parcela || !meses.includes(l.fatura)) return;
      const k = N.norm(l.descricao); if (ja.has(k)) return;
      (g[k] = g[k] || []).push(l);
    });
    return Object.values(g).filter(ls => {
      const ms = new Set(ls.map(l => l.fatura)), v = ls.map(l => l.valor);
      return ms.size >= 4 && ls.length <= ms.size + 1 && Math.min(...v) > 0 && Math.max(...v) / Math.min(...v) < 1.25;
    }).map(ls => ls.sort((a, b) => a.fatura < b.fatura ? 1 : -1)[0]);
  };

  N.sugerirCategoria = (d, desc) => {
    const k = N.norm(desc); if (k.length < 2) return '';
    const conta = f => {
      const t = {}; d.lancamentos.forEach(l => { if (l.categoria && l.categoria !== 'A classificar' && f(N.norm(l.descricao))) t[l.categoria] = (t[l.categoria] || 0) + 1; });
      return (Object.entries(t).sort((a, b) => b[1] - a[1])[0] || [''])[0];
    };
    return conta(x => x === k) || conta(x => x.startsWith(k)) || conta(x => x && x.split(' ')[0] === k.split(' ')[0]);
  };

  // Gastos mais repetidos nas faturas recentes, para lançar com um toque.
  N.frequentes = (d, hoje, n) => {
    const ab = N.faturaDe(hoje, N.cfg(d)), de = N.mesSoma(ab, -2), fixo = new Set(d.fixos.map(f => N.norm(f.descricao))), g = {};
    d.lancamentos.forEach(l => {
      const m = N.mesDe(l), k = N.norm(l.descricao);
      if (m < de || m > ab || l.parcela || fixo.has(k) || !k) return;
      (g[k] = g[k] || { n: 0 }).n++; g[k].l = l;
    });
    return Object.values(g).filter(x => x.n > 1).sort((a, b) => b.n - a.n).slice(0, n).map(x => ({ descricao: x.l.descricao, categoria: x.l.categoria, forma: x.l.forma }));
  };

  N.saldoEmprestimo = (d, e) => {
    const dev = soma(d.devolucoes.filter(x => x.emprestimo === e.id), x => x.valor);
    return { devolvido: dev, falta: N.r2(e.valor - dev) };
  };

  N.patrimonio = d => {
    const conta = new Set(d.ativos.filter(a => a.no_total === 'sim').map(a => a.id)), t = {}, por = {};
    d.saldos.forEach(s => { por[s.id] = s.valor; });
    d.saldos.forEach(s => {
      if (!conta.has(s.ativo)) return;
      const x = t[s.mes] = t[s.mes] || { mes: s.mes, total: 0, rend: 0, temAporte: false };
      x.total += s.valor; if (s.aporte !== '' && s.aporte !== undefined) { const antes = por[N.mesSoma(s.mes, -1) + '_' + s.ativo]; if (antes !== undefined) { x.rend += s.valor - antes - s.aporte; x.temAporte = true; } }
    });
    const l = Object.values(t).sort((a, b) => a.mes < b.mes ? -1 : 1);
    l.forEach((x, i) => {
      x.total = N.r2(x.total);
      x.variacao = i ? N.r2(x.total - l[i - 1].total) : null;
      x.rendimento = x.temAporte ? N.r2(x.rend) : null;
    });
    return l;
  };
  // Dezembro contra dezembro do ano anterior (ou o primeiro mês registrado).
  N.anos = d => {
    const l = N.patrimonio(d), out = [];
    [...new Set(l.map(x => x.mes.slice(0, 4)))].forEach(a => {
      const do1 = l.filter(x => x.mes.startsWith(a)), antes = l.filter(x => x.mes < a + '-01').pop() || do1[0], fim = do1[do1.length - 1];
      out.push({ ano: a, de: antes.mes, ate: fim.mes, total: fim.total, ganho: N.r2(fim.total - antes.total), pct: antes.total ? fim.total / antes.total - 1 : 0 });
    });
    return out;
  };

  N.avisos = (d, hoje) => {
    const out = [], mes = hoje.slice(0, 7), ab = N.faturaAberta(d, hoje), c = N.cfg(d);
    if (!c.confirmado) out.push({ nivel: 'info', texto: `Confirme o dia de fechamento do cartão. Por enquanto o aplicativo usa o dia ${c.fechamento}.`, ir: 'ajustes' });
    const pend = d.mensal.filter(m => m.mes === mes && m.tipo === 'conta' && !m.pago), lim = N.iso(new Date(new Date(hoje + 'T12:00').getTime() + 5 * 864e5));
    pend.filter(m => m.vencimento && m.vencimento < hoje).forEach(m => out.push({ nivel: 'erro', texto: `${m.descricao} venceu e não foi marcada como paga.`, ir: 'contas' }));
    pend.filter(m => m.vencimento && m.vencimento >= hoje && m.vencimento <= lim).forEach(m => out.push({ nivel: 'alerta', texto: `${m.descricao} vence dia ${Number(m.vencimento.slice(8))}.`, ir: 'contas' }));
    const semData = pend.filter(m => !m.vencimento).length;
    if (semData) out.push({ nivel: 'info', texto: semData === 1 ? 'Uma conta deste mês ainda não foi marcada como paga.' : `${semData} contas deste mês ainda não foram marcadas como pagas.`, ir: 'contas' });
    if (ab.media && ab.total > ab.media * 1.2) out.push({ nivel: 'alerta', texto: `A fatura aberta está ${Math.round((ab.total / ab.media - 1) * 100)}% acima da média das últimas seis.`, ir: 'cartao' });
    const pc = N.porCategoria(d, ab.mes);
    d.categorias.forEach(k => {
      if (!k.limite) return; const g = pc[k.nome] || 0;
      if (g > k.limite) out.push({ nivel: 'erro', texto: `${k.nome} passou do limite na fatura aberta.`, ir: 'mes' });
      else if (g >= k.limite * .8) out.push({ nivel: 'alerta', texto: `${k.nome} já usou ${Math.round(g / k.limite * 100)}% do limite.`, ir: 'mes' });
    });
    return out;
  };

  raiz.N = N;
  if (typeof module !== 'undefined') module.exports = N;
})(typeof window !== 'undefined' ? window : globalThis);
