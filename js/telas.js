(function () {
  'use strict';
  const { h, v, rs } = UI, T = {};
  const pt = c => h('span', { class: 'pt', estilo: { background: `var(--${c})` } });
  const vir = (S, ch, val) => { S[ch] = val; App.render(); };

  /* ---------- Mês ---------- */
  T.mes = S => {
    const d = S.d, m = S.mes, r = N.resumo(d, m, S.hoje), ab = N.faturaAberta(d, S.hoje), av = N.avisos(d, S.hoje);
    const seg = [['contas', 'Contas', r.contas], ['cartao', 'Fatura do cartão', r.cartao], ['pix', 'Pix e débito', r.pix]];
    const base = Math.max(r.renda, r.gasto, 1), futuro = m > S.hoje.slice(0, 7);
    const med = N.mediasCategoria(d, m, 6), pc = N.porCategoria(d, m), lim = {}; d.categorias.forEach(c => { lim[c.nome] = c.limite || 0; });
    const cats = Object.entries(pc).filter(x => x[1]).sort((a, b) => b[1] - a[1]), maior = Math.max(1, ...cats.map(c => Math.max(c[1], lim[c[0]] || 0)));
    const pj = N.projecao(d, S.hoje, 6);
    return [
      h('div', { class: 'topo' }, UI.passo(m, x => vir(S, 'mes', x)), m !== S.hoje.slice(0, 7) && h('button', { class: 'lk', onclick: () => vir(S, 'mes', S.hoje.slice(0, 7)) }, 'Voltar ao mês atual')),
      av.length > 0 && m === S.hoje.slice(0, 7) && h('ul', { class: 'avisos' }, av.map(a => h('li', null, h('button', { class: a.nivel, onclick: () => { if (a.ir === 'mes') { S.mes = ab.mes; App.render(); } else App.ir(a.ir); } }, a.texto)))),
      h('section', { class: 'bloco' },
        h('p', { class: 'grande' }, r.sobra >= 0 ? [futuro ? 'Devem sobrar ' : 'Sobram ', v(r.sobra)] : [futuro ? 'Devem faltar ' : 'Faltam ', v(-r.sobra, 'erro')]),
        h('div', { class: 'regua', role: 'img', 'aria-label': `Entram ${rs(r.renda)} e saem ${rs(r.gasto)}` },
          seg.filter(x => x[2] > 0).map(x => h('i', { title: x[1], estilo: { background: `var(--${x[0]})`, width: x[2] / base * 100 + '%' } })),
          r.sobra > 0 && h('i', { title: 'Sobra', estilo: { background: 'var(--sobra)', flex: '1' } })),
        h('div', { class: 'escala' }, h('span', null, r.sobra < 0 ? 'A régua inteira é o que sai; a renda cobre ' + UI.pct(r.renda / base) : 'A régua inteira é a renda do mês'), h('span', null, v(base))),
        h('dl', { class: 'legenda' }, h('div', null, h('dt', null, 'Renda'), h('dd', null, v(r.renda))),
          seg.map(x => h('div', null, h('dt', null, pt(x[0]), x[1]), h('dd', null, v(x[2])))))),
      h('div', { class: 'duas' },
        UI.bloco('Fatura aberta', h('button', { class: 'lk', onclick: () => { S.fatura = ab.mes; App.ir('cartao'); } }, 'Ver compras'),
          h('p', null, UI.cap(UI.mes(ab.mes)) + ', fecha em ' + UI.dia(ab.fecha).slice(0, 5) + '. Até agora: ', v(ab.total), '.'),
          h('p', { class: 'grande' }, ab.livre >= 0 ? v(ab.livre) : v(ab.livre, 'erro')),
          h('p', { class: 'sub' }, ab.livre > 0 ? ['Ainda cabem no cartão e no Pix sem passar da renda de ' + UI.mes(ab.mes) + '. São ', v(ab.porDia), ` por dia nos próximos ${ab.dias} dias.`] : `O que já foi gasto passa do que cabe na renda de ${UI.mes(ab.mes)}.`),
          h('p', { class: 'nota' }, ab.meta ? ['Já descontada sua meta de guardar ', v(ab.meta), ' por mês.'] : ['Defina em Ajustes quanto quer guardar por mês para este número já descontar a meta.'])),
        UI.bloco('Gastos por categoria', h('button', { class: 'lk', onclick: () => App.ir('ajustes') }, 'Definir limites'),
          cats.length ? h('ul', { class: 'lista' }, cats.map(([c, x]) => h('li', null,
            h('button', { class: 'linha', onclick: () => { S.fatura = m; S.fcat = c; S.busca = ''; App.ir('cartao'); } }, c), v(x, lim[c] && x > lim[c] ? 'erro' : ''),
            h('div', { class: 'barra' }, h('i', { class: lim[c] && x > lim[c] ? 'estouro' : '', estilo: { width: Math.max(0, x) / maior * 100 + '%' } }), lim[c] > 0 && h('b', { title: 'Limite', estilo: { left: `calc(${lim[c] / maior * 100}% - 2px)` } })),
            h('span', { class: 'sub' }, lim[c] ? ['Limite ', v(lim[c]), x > lim[c] ? ', passou ' : ', restam ', v(Math.abs(lim[c] - x))] : med[c] ? ['Média de seis meses ', v(med[c])] : 'Sem gasto nos seis meses anteriores')))) : h('p', { class: 'vazio' }, 'Nenhum gasto neste mês. Toque em Lançar para registrar o primeiro.'))),
      UI.bloco('Próximas seis faturas', null,
        h('dl', { class: 'legenda', estilo: { 'margin-top': '0', 'margin-bottom': '12px' } }, h('div', null, h('dt', null, pt('cartao'), 'Já comprometido')), h('div', null, h('dt', null, pt('contas'), 'Estimativa pelo seu ritmo'))),
        UI.colunas(pj.map(p => ({ r: UI.mesCurto(p.mes), partes: [{ v: p.comprometido, cor: 'var(--cartao)' }, { v: p.estimativa, cor: 'var(--contas)' }], clique: () => vir(S, 'mes', p.mes), dica: `${UI.cap(UI.mesAno(p.mes))}\nComprometido ${rs(p.comprometido)}\nEstimativa ${rs(p.estimativa)}\nRenda ${rs(p.renda)}` })), null, 220),
        h('details', null, h('summary', null, 'Ver em tabela'), h('div', { class: 'rol' }, h('table', null, h('tr', null, ['Mês', 'Renda', 'Comprometido', 'Estimativa', 'Sobra prevista'].map(x => h('th', null, x))), pj.map(p => h('tr', null, h('td', null, UI.cap(UI.mesAno(p.mes))), [p.renda, p.comprometido, p.estimativa].map(x => h('td', null, v(x))), h('td', null, v(p.sobra, p.sobra < 0 ? 'erro' : ''))))))),
        h('p', { class: 'nota' }, 'Comprometido soma contas, assinaturas, parcelas e compras já lançadas. A estimativa parte da média do que você costuma lançar no cartão nas seis últimas faturas.'))
    ];
  };

  /* ---------- Cartão e gastos ---------- */
  T.cartao = S => {
    const d = S.d, m = S.fatura, c = N.cfg(d), t = N.faturas(d), aberta = N.faturaDe(S.hoje, c);
    const itens = N.itensDoMes(d, m), tot = t[m] || 0, pix = N.soma(itens.filter(l => l.forma === 'pix'), l => l.valor);
    const cs = [...new Set(itens.map(l => l.categoria || 'A classificar'))].sort(), k = N.norm(S.busca || '');
    if (S.fcat && !cs.includes(S.fcat)) cs.push(S.fcat);
    const filtra = () => itens.filter(l => (!S.fcat || (l.categoria || 'A classificar') === S.fcat) && (!N.norm(S.busca || '') || N.norm(l.descricao).includes(N.norm(S.busca))));
    const lista = h('ul', { class: 'lista' }), cab = h('p', { class: 'sub' });
    const desenha = () => {
      const f = filtra().sort((a, b) => (b.data || '') < (a.data || '') ? -1 : (b.data || '') > (a.data || '') ? 1 : 0);
      cab.replaceChildren(`${f.length} ${f.length === 1 ? 'lançamento' : 'lançamentos'}, `, v(N.soma(f, l => l.valor)));
      lista.replaceChildren(...f.map(l => h('li', null, h('div', { class: 'd' }, h('button', { class: 'linha', onclick: () => T.lancar(S, l) }, l.descricao, l.parcela ? ` ${l.parcela}/${l.parcelas}` : ''),
        h('div', { class: 'sub' }, [l.categoria || 'A classificar', l.forma === 'pix' ? 'Pix ou débito' : '', UI.dia(l.data)].filter(Boolean).join(', '))), v(l.valor))));
      if (!f.length) lista.append(h('li', null, h('span', { class: 'vazio' }, itens.length ? 'Nada encontrado com esse filtro.' : 'Nenhum gasto neste mês.')));
    };
    desenha();
    const ult = Array.from({ length: 13 }, (_, i) => N.mesSoma(aberta, i - 12)), med = N.mediaFaturas(d, aberta, 6), rec = N.recorrentes(d, S.hoje), cls = d.lancamentos.filter(l => !l.categoria || l.categoria === 'A classificar').length;
    const fecha = N.fechamentoDe(m, c);
    return [
      h('div', { class: 'topo' }, UI.passo(m, x => vir(S, 'fatura', x), 'Fatura de ' + UI.mesCurto(m))),
      h('section', { class: 'bloco' }, h('p', { class: 'grande' }, v(tot)),
        h('p', { class: 'sub' }, `${S.hoje < fecha ? 'Fecha' : 'Fechou'} em ${UI.dia(fecha)}, vence em ${UI.dia(N.dataNoMes(m, c.vencimento))}.`, pix ? [' Pix e débito no mês: ', v(pix), '.'] : ''),
        h('div', { estilo: { 'margin-top': '18px' } }, UI.colunas(ult.map(x => ({ r: UI.mesCurto(x), sel: x === m || !ult.includes(m), partes: [{ v: t[x] || 0, cor: 'var(--cartao)' }], clique: () => vir(S, 'fatura', x), dica: `${UI.cap(UI.mesAno(x))}\n${rs(t[x])}` })), { v: med, nome: 'Média de seis faturas: ' + rs(med) }))),
      UI.bloco('Lançamentos', cab,
        h('div', { class: 'filtros' }, h('input', { type: 'search', placeholder: 'Buscar por descrição', 'aria-label': 'Buscar por descrição', value: S.busca || '', oninput: e => { S.busca = e.target.value; desenha(); } }),
          h('select', { 'aria-label': 'Filtrar por categoria', value: '', onchange: e => vir(S, 'fcat', e.target.value) }, h('option', { value: '' }, 'Todas as categorias'), cs.map(x => h('option', { value: x, selected: S.fcat === x }, x)))),
        lista),
      rec.length > 0 && UI.bloco('Parecem se repetir todo mês', null, h('ul', { class: 'lista' }, rec.map(l => h('li', null, h('div', { class: 'd' }, l.descricao, h('div', { class: 'sub' }, 'Última cobrança ', v(l.valor))),
        h('button', { class: 'bt sec', onclick: () => T.fixo(S, null, { tipo: 'assinatura', descricao: l.descricao, valor: l.valor, categoria: l.categoria, inicio: N.mesSoma(l.fatura, 1) }) }, 'Tornar fixo')))),
        h('p', { class: 'nota' }, 'Um gasto fixo entra sozinho em cada fatura nova e aparece na previsão dos próximos meses.')),
      cls > 0 && UI.bloco('Gastos sem categoria', h('button', { class: 'lk', onclick: () => T.classificar(S) }, 'Classificar'), h('p', { class: 'sub' }, `${cls} lançamentos em todo o histórico ainda não têm categoria.`))
    ];
  };

  T.lancar = (S, l) => {
    const d = S.d, c = N.cfg(d), novo = !l, ds = [...new Set(d.lancamentos.slice(-900).reverse().map(x => String(x.descricao)))].slice(0, 250);
    const futuras = l && l.grupo ? d.lancamentos.filter(x => x.grupo === l.grupo && Number(x.parcela) >= Number(l.parcela)) : [];
    let manual = !!l && !!l.categoria && l.categoria !== 'A classificar';
    const apaga = ls => App.gravar([{ tabela: 'lancamentos', excluir: ls.map(x => x.id) }], ls.length > 1 ? 'Parcelas excluídas' : 'Lançamento excluído');
    UI.form(novo ? 'Lançar gasto' : 'Editar lançamento', [
      { n: 'valor', r: novo ? 'Valor total' : 'Valor', t: 'valor', v: l && l.valor, neg: true },
      { n: 'descricao', r: 'O que foi', t: 'texto', v: l && l.descricao, lista: ds },
      { n: 'forma', r: 'Pago com', t: 'sel', op: [['cartao', 'Cartão'], ['pix', 'Pix ou débito']], v: l ? l.forma : (S.ultForma || 'cartao'), par: 1 },
      { n: 'categoria', r: 'Categoria', t: 'sel', op: d.categorias.map(x => x.nome), v: (l && l.categoria) || 'A classificar', par: 1 },
      { n: 'parcelas', r: 'Parcelas', t: 'num', min: 1, max: 48, v: 1, mais: 1 },
      { n: 'data', r: 'Data', t: 'data', v: l ? l.data : S.hoje, req: novo || l.forma === 'pix', mais: novo },
      { n: 'fatura', r: 'Fatura', t: 'mes', v: l ? l.fatura : N.faturaDe(S.hoje, c), mais: novo }
    ].filter(x => novo || x.n !== 'parcelas'), o => {
      if (o.valor === 0) throw new Error('O valor não pode ser zero.');
      if (o.forma === 'pix' && !o.data) throw new Error('Informe a data do Pix ou débito.');
      const b = { descricao: o.descricao, categoria: o.categoria, forma: o.forma, data: o.data, obs: l ? l.obs : '', origem: l ? l.origem : 'app' };
      let linhas;
      if (!novo) linhas = [Object.assign({}, l, b, { valor: o.valor, fatura: o.forma === 'cartao' ? o.fatura : '' }, o.forma === 'pix' ? { parcela: '', parcelas: '', grupo: '' } : {})];
      else {
        const n = o.forma === 'cartao' ? o.parcelas : 1, g = n > 1 ? UI.uid() : '';
        linhas = N.parcelar(o.valor, n).map((x, i) => Object.assign({ id: UI.uid() }, b, { valor: x, fatura: o.forma === 'cartao' ? N.mesSoma(o.fatura, i) : '', parcela: n > 1 ? i + 1 : '', parcelas: n > 1 ? n : '', grupo: g }));
        S.ultForma = o.forma;
      }
      App.gravar([{ tabela: 'lancamentos', linhas }], novo ? (linhas.length > 1 ? `Lançado em ${linhas.length} parcelas` : 'Gasto lançado') : 'Lançamento salvo');
    }, {
      botao: novo ? 'Lançar' : 'Salvar', mais: 'Parcelas, data e fatura',
      perigo: novo ? [] : [['Excluir', () => apaga([l])]].concat(futuras.length > 1 ? [['Excluir desta em diante', () => apaga(futuras)]] : []),
      pronto: (el, cx, dlg) => {
        dlg.classList.add('lanca');
        const fr = novo ? N.frequentes(d, S.hoje, 8) : [];
        if (fr.length) cx.descricao.append(h('div', { class: 'atalhos', role: 'group', 'aria-label': 'Gastos frequentes' }, fr.map(x => h('button', { type: 'button', onclick: () => { el.descricao.value = x.descricao; el.categoria.value = x.categoria || 'A classificar'; el.forma.value = x.forma; ver(); if (!el.valor.value) el.valor.focus(); } }, x.descricao))));
        const ver = () => { const q = el.forma.value === 'cartao'; cx.fatura.hidden = !q; if (cx.parcelas) cx.parcelas.hidden = !q; };
        ver(); el.forma.addEventListener('change', ver);
        el.data.addEventListener('change', () => { if (novo && /^20\d\d-/.test(el.data.value)) el.fatura.value = N.faturaDe(el.data.value, c); });
        el.categoria.addEventListener('change', () => { manual = true; });
        el.descricao.addEventListener('input', () => { if (!manual) el.categoria.value = N.sugerirCategoria(d, el.descricao.value) || 'A classificar'; });
        el.valor.focus();
      }
    });
  };

  T.classificar = S => {
    const d = S.d, g = {};
    d.lancamentos.forEach(l => { if (!l.categoria || l.categoria === 'A classificar') { const k = N.norm(l.descricao); (g[k] = g[k] || []).push(l); } });
    const gs = Object.values(g).sort((a, b) => N.soma(b, x => x.valor) - N.soma(a, x => x.valor)).slice(0, 15);
    UI.form('Classificar gastos', gs.map((ls, i) => ({ n: 'g' + i, r: `${ls[0].descricao} (${ls.length > 1 ? ls.length + ' vezes, ' : ''}${rs(N.soma(ls, x => x.valor))})`, t: 'sel', op: d.categorias.map(x => x.nome), v: 'A classificar' })), o => {
      const linhas = []; gs.forEach((ls, i) => { if (o['g' + i] !== 'A classificar') ls.forEach(l => linhas.push(Object.assign({}, l, { categoria: o['g' + i] }))); });
      if (!linhas.length) throw new Error('Escolha a categoria de pelo menos um gasto.');
      App.gravar([{ tabela: 'lancamentos', linhas }], 'Categorias salvas');
    }, { texto: 'Cada escolha vale para todos os lançamentos com a mesma descrição.' });
  };

  /* ---------- Contas ---------- */
  T.contas = S => {
    const d = S.d, m = S.mes, grupo = (tipo, tit, feito) => {
      const ls = d.mensal.filter(x => x.mes === m && x.tipo === tipo).sort((a, b) => (a.vencimento || '9') < (b.vencimento || '9') ? -1 : 1), pv = m >= S.hoje.slice(0, 7) ? N.previstos(d, m, tipo) : [];
      const falta = N.soma(ls.filter(x => !x.pago), x => x.valor);
      return UI.bloco(tit, h('span', { class: 'sub' }, v(N.soma(ls, x => x.valor) + N.soma(pv, x => x.valor)), falta ? [', falta ' + (tipo === 'conta' ? 'pagar ' : 'receber '), v(falta)] : ''),
        h('ul', { class: 'lista' }, ls.map(x => h('li', null, h('div', { class: 'marca' }, h('input', { type: 'checkbox', checked: !!x.pago, 'aria-label': `${x.descricao}: ${feito}`, onchange: e => App.gravar([{ tabela: 'mensal', linhas: [Object.assign({}, x, { pago: e.target.checked ? 'sim' : '' })] }]) }),
          h('div', { class: 'd' }, h('button', { class: 'linha', onclick: () => T.conta(S, x) }, x.descricao), h('div', { class: 'sub' }, [x.pago ? UI.cap(feito) : x.vencimento ? (tipo === 'conta' ? 'Vence ' : 'Prevista para ') + UI.dia(x.vencimento) : 'Sem data', x.obs].filter(Boolean).join('. ')))), v(x.valor))),
          pv.map(f => h('li', null, h('div', { class: 'd' }, f.descricao, h('div', { class: 'sub' }, 'Prevista')), v(f.valor)))),
        !ls.length && !pv.length && h('p', { class: 'vazio' }, tipo === 'conta' ? 'Nenhuma conta neste mês.' : 'Nenhuma renda neste mês.'),
        h('button', { class: 'lk', onclick: () => T.conta(S, null, tipo) }, tipo === 'conta' ? 'Adicionar conta avulsa' : 'Adicionar renda avulsa'));
    };
    const fx = t => d.fixos.filter(f => f.tipo === t), nomes = { conta: 'Conta', renda: 'Renda', assinatura: 'No cartão' };
    return [h('div', { class: 'topo' }, UI.passo(m, x => vir(S, 'mes', x))),
      h('div', { class: 'duas' }, grupo('conta', 'Contas', 'paga'), grupo('renda', 'Renda', 'recebida')),
      UI.bloco('O que se repete todo mês', h('button', { class: 'lk', onclick: () => T.fixo(S) }, 'Adicionar fixo'),
        h('ul', { class: 'lista' }, ['conta', 'assinatura', 'renda'].flatMap(fx).map(f => h('li', null, h('div', { class: 'd' }, h('button', { class: 'linha', onclick: () => T.fixo(S, f) }, f.descricao), h('div', { class: 'sub' }, [nomes[f.tipo], f.dia ? 'dia ' + f.dia : f.tipo === 'assinatura' ? '' : 'sem dia definido', f.fim ? 'até ' + UI.mesCurto(f.fim) : '', f.ativo ? '' : 'pausado'].filter(Boolean).join(', '))), v(f.valor)))),
        h('p', { class: 'nota' }, 'Com o dia de vencimento preenchido, o aplicativo avisa cinco dias antes e quando a conta atrasa.'))];
  };
  T.conta = (S, x, tipo) => {
    const cta = (x ? x.tipo : tipo) === 'conta';
    UI.form(x ? 'Editar ' + (cta ? 'conta' : 'renda') : cta ? 'Conta avulsa' : 'Renda avulsa', [
      { n: 'descricao', r: 'Descrição', t: 'texto', v: x && x.descricao }, { n: 'valor', r: 'Valor', t: 'valor', v: x && x.valor, par: 1 },
      { n: 'vencimento', r: cta ? 'Vencimento' : 'Data prevista', t: 'data', v: x && x.vencimento, req: false, par: 1 },
      ...(cta ? [{ n: 'categoria', r: 'Categoria', t: 'sel', op: S.d.categorias.map(c => c.nome), v: (x && x.categoria) || 'Casa e contas' }] : []),
      { n: 'pago', r: cta ? 'Já foi paga' : 'Já foi recebida', t: 'check', v: x && x.pago }
    ], o => App.gravar([{ tabela: 'mensal', linhas: [Object.assign({ id: UI.uid(), mes: S.mes, tipo, fixo: '', origem: 'app', obs: '', categoria: '' }, x, o, { pago: o.pago ? 'sim' : '' })] }], 'Salvo'),
    { perigo: x ? [['Excluir deste mês', () => App.gravar([{ tabela: 'mensal', excluir: [x.id] }], 'Excluído')]] : [] });
  };
  T.fixo = (S, f, ini) => {
    const b = f || ini || {};
    UI.form(f ? 'Editar fixo' : 'Novo fixo', [
      { n: 'descricao', r: 'Descrição', t: 'texto', v: b.descricao },
      { n: 'tipo', r: 'Tipo', t: 'sel', op: [['conta', 'Conta paga fora do cartão'], ['assinatura', 'Cobrança no cartão'], ['renda', 'Renda']], v: b.tipo || 'conta' },
      { n: 'valor', r: 'Valor por mês', t: 'valor', v: b.valor, par: 1 }, { n: 'dia', r: 'Dia do mês', t: 'num', min: 1, max: 31, v: b.dia, req: false, par: 1 },
      { n: 'categoria', r: 'Categoria', t: 'sel', op: S.d.categorias.map(c => c.nome), v: b.categoria || 'Casa e contas' },
      { n: 'inicio', r: 'Começa em', t: 'mes', v: b.inicio || S.hoje.slice(0, 7), par: 1 }, { n: 'fim', r: 'Termina em', t: 'mes', v: b.fim, req: false, par: 1, dica: 'Útil para financiamento' },
      ...(f ? [{ n: 'ativo', r: 'Ativo', t: 'check', v: b.ativo }] : [])
    ], o => {
      const n = Object.assign({ id: UI.uid() }, f, o, { ativo: f ? (o.ativo ? 'sim' : '') : 'sim', categoria: o.tipo === 'renda' ? '' : o.categoria });
      const ops = [{ tabela: 'fixos', linhas: [n] }], mes = S.hoje.slice(0, 7), at = f && S.d.mensal.find(x => x.id === 'fx_' + f.id + '_' + mes && !x.pago);
      if (at && n.tipo === at.tipo) ops.push({ tabela: 'mensal', linhas: [Object.assign({}, at, { descricao: n.descricao, valor: n.valor, categoria: n.categoria, vencimento: n.dia ? N.dataNoMes(mes, n.dia) : '' })] });
      App.gravar(ops, 'Fixo salvo'); App.abrirMes();
    }, { perigo: f ? [['Excluir', () => App.gravar([{ tabela: 'fixos', excluir: [f.id] }], 'Fixo excluído')]] : [], pronto: (el, cx) => { const q = () => { cx.categoria.hidden = el.tipo.value === 'renda'; }; q(); el.tipo.addEventListener('change', q); }, texto: f ? 'A mudança vale do mês atual em diante. Meses já pagos não mudam.' : '' });
  };

  /* ---------- Patrimônio ---------- */
  T.patrimonio = S => {
    const d = S.d, p = N.patrimonio(d);
    const cab = h('div', { class: 'topo' }, h('h1', null, 'Patrimônio'), h('button', { class: 'bt sec', onclick: () => T.saldos(S) }, 'Informar saldos do mês'));
    if (!p.length) return [cab, h('p', { class: 'vazio' }, 'Informe os saldos das suas contas para começar o histórico.')];
    const u = p[p.length - 1], m = u.mes, ant = N.mesSoma(m, -1), an = N.anos(d).reverse(), val = (a, x) => (d.saldos.find(s => s.id === x + '_' + a.id) || {}).valor;
    const linhas = d.ativos.filter(a => val(a, m) || val(a, ant)).sort((a, b) => a.ordem - b.ordem);
    return [cab,
      h('section', { class: 'bloco' }, h('p', { class: 'grande' }, v(u.total)), h('p', { class: 'sub' }, UI.cap(UI.mesAno(m)), u.variacao !== null ? [', ', v(Math.abs(u.variacao)), u.variacao >= 0 ? ' a mais que no mês anterior.' : ' a menos que no mês anterior.'] : '.', u.rendimento !== null ? [' Rendimento das contas com depósito informado: ', v(u.rendimento), '.'] : ''),
        h('div', { estilo: { 'margin-top': '18px' } }, UI.linha(p.map(x => ({ r: UI.mesCurto(x.mes), v: x.total, dica: `${UI.cap(UI.mesAno(x.mes))}\n${rs(x.total)}${x.variacao !== null ? '\nVariação ' + rs(x.variacao) : ''}` }))))),
      h('div', { class: 'duas' },
        UI.bloco('Onde está', h('button', { class: 'lk', onclick: () => T.ativo(S) }, 'Adicionar conta'), h('div', { class: 'rol' }, h('table', null, h('tr', null, h('th', null, 'Conta'), h('th', null, 'Saldo'), h('th', null, 'No mês')),
          linhas.map(a => { const x = val(a, m) || 0, y = val(a, ant); return h('tr', null, h('td', null, h('button', { class: 'lk', onclick: () => T.ativo(S, a) }, a.nome), h('div', { class: 'sub' }, a.banco + (a.no_total ? '' : ', fora do total'))), h('td', null, v(x)), h('td', null, y ? h('span', { class: x < y ? 'erro' : '' }, UI.pct(x / y - 1)) : '')); })))),
        UI.bloco('Ano a ano', null, h('div', { class: 'rol' }, h('table', null, h('tr', null, ['Ano', 'No fim', 'Cresceu', ''].map(x => h('th', null, x))), an.map(x => h('tr', null, h('td', null, x.ano), h('td', null, v(x.total)), h('td', null, v(x.ganho)), h('td', null, UI.pct(x.pct)))))),
          h('p', { class: 'nota' }, 'O crescimento soma rendimento e depósitos. Ao informar os saldos, preencha também quanto depositou: o aplicativo separa um do outro.')))];
  };
  T.saldos = S => {
    const d = S.d, atv = d.ativos.filter(a => a.ativo).sort((a, b) => a.ordem - b.ordem);
    const val = (a, m) => d.saldos.find(s => s.id === m + '_' + a.id), abre = m => {
      const q = a => { const x = val(a, m); return x ? x.valor : undefined; };
      const dl = UI.form('Saldos de ' + UI.mesAno(m), [{ n: 'mes', r: 'Mês', t: 'mes', v: m }].concat(atv.flatMap(a => { const ant = val(a, N.mesSoma(m, -1)), x = val(a, m); return [{ n: 's_' + a.id, r: `${a.nome}, ${a.banco}`, t: 'valor', v: q(a), neg: true, req: false, par: 1, dica: ant ? 'Mês anterior: ' + rs(ant.valor) : null }, { n: 'a_' + a.id, r: 'Depósito menos saque', t: 'valor', v: x ? x.aporte : '', neg: true, req: false, par: 1 }]; })), o => {
        const linhas = atv.filter(a => o['s_' + a.id] !== '').map(a => ({ id: o.mes + '_' + a.id, mes: o.mes, ativo: a.id, valor: o['s_' + a.id], aporte: o['a_' + a.id] }));
        if (!linhas.length) throw new Error('Informe pelo menos um saldo.');
        App.gravar([{ tabela: 'saldos', linhas }], 'Saldos salvos');
      }, { pronto: el => el.mes.addEventListener('change', () => { if (/^20\d\d-\d\d$/.test(el.mes.value)) { dl.close(); dl.remove(); abre(el.mes.value); } }), texto: 'Preencha o saldo que aparece no aplicativo de cada banco. Com o depósito (ou 0), o aplicativo calcula quanto aquela conta rendeu.' });
    };
    abre(S.hoje.slice(0, 7));
  };
  T.ativo = (S, a) => UI.form(a ? 'Editar conta' : 'Nova conta', [{ n: 'nome', r: 'Nome', t: 'texto', v: a && a.nome }, { n: 'banco', r: 'Instituição', t: 'texto', v: a && a.banco }, { n: 'no_total', r: 'Somar no patrimônio total', t: 'check', v: a ? a.no_total : true }, { n: 'ativo', r: 'Pedir o saldo todo mês', t: 'check', v: a ? a.ativo : true }],
    o => App.gravar([{ tabela: 'ativos', linhas: [Object.assign({ id: UI.uid(), ordem: S.d.ativos.length + 1 }, a, o, { no_total: o.no_total ? 'sim' : '', ativo: o.ativo ? 'sim' : '' })] }], 'Conta salva'));

  /* ---------- Empréstimos ---------- */
  T.emprestimos = S => {
    const d = S.d, ls = d.emprestimos.map(e => Object.assign({ e }, N.saldoEmprestimo(d, e))).sort((a, b) => a.e.data < b.e.data ? 1 : -1), ab = ls.filter(x => x.falta > 0), ok = ls.filter(x => x.falta <= 0);
    const item = x => h('li', null, h('div', { class: 'd' }, h('button', { class: 'linha', onclick: () => T.emprestimo(S, x.e) }, x.e.pessoa, x.e.descricao ? ', ' + x.e.descricao : ''), h('div', { class: 'sub' }, UI.dia(x.e.data), '. Devolvido ', v(x.devolvido), ' de ', v(x.e.valor))),
      h('div', { class: 'dir' }, x.falta > 0 ? [h('div', null, v(x.falta)), h('button', { class: 'lk', onclick: () => T.devolver(S, x) }, 'Registrar devolução')] : 'Quitado'),
      h('div', { class: 'barra' }, h('i', { estilo: { width: Math.max(0, Math.min(1, x.devolvido / x.e.valor)) * 100 + '%', background: 'var(--pix)' } })));
    return [h('div', { class: 'topo' }, h('h1', null, 'Empréstimos'), h('button', { class: 'bt sec', onclick: () => T.emprestimo(S) }, 'Registrar empréstimo')),
      h('section', { class: 'bloco' }, h('p', { class: 'grande' }, v(N.soma(ab, x => x.falta))), h('p', { class: 'sub' }, 'Ainda a receber'), ab.length ? h('ul', { class: 'lista', estilo: { 'margin-top': '14px' } }, ab.map(item)) : h('p', { class: 'vazio' }, 'Ninguém está devendo nada.')),
      ok.length > 0 && UI.bloco('Quitados', null, h('ul', { class: 'lista' }, ok.map(item)))];
  };
  T.emprestimo = (S, e) => {
    const dv = e ? S.d.devolucoes.filter(x => x.emprestimo === e.id) : [];
    UI.form(e ? 'Editar empréstimo' : 'Registrar empréstimo', [{ n: 'pessoa', r: 'Para quem', t: 'texto', v: e && e.pessoa }, { n: 'descricao', r: 'Motivo', t: 'texto', v: e && e.descricao, req: false }, { n: 'valor', r: 'Valor', t: 'valor', v: e && e.valor, par: 1 }, { n: 'data', r: 'Data', t: 'data', v: e ? e.data : S.hoje, par: 1 }, { n: 'parcelas', r: 'Combinado em quantas vezes', t: 'num', min: 1, max: 120, v: e && e.parcelas, req: false }],
      o => App.gravar([{ tabela: 'emprestimos', linhas: [Object.assign({ id: UI.uid() }, e, o)] }], 'Empréstimo salvo'),
      { texto: dv.length ? 'Devoluções: ' + dv.map(x => UI.dia(x.data) + ' ' + rs(x.valor)).join('; ') : '', perigo: e ? [['Excluir', () => App.gravar([{ tabela: 'emprestimos', excluir: [e.id] }, ...(dv.length ? [{ tabela: 'devolucoes', excluir: dv.map(x => x.id) }] : [])], 'Empréstimo excluído')]] : [] });
  };
  T.devolver = (S, x) => UI.form('Devolução de ' + x.e.pessoa, [{ n: 'valor', r: 'Valor devolvido', t: 'valor', v: x.e.parcelas ? Math.min(x.falta, N.r2(x.e.valor / x.e.parcelas)) : x.falta, par: 1 }, { n: 'data', r: 'Data', t: 'data', v: S.hoje, par: 1 }],
    o => App.gravar([{ tabela: 'devolucoes', linhas: [Object.assign({ id: UI.uid(), emprestimo: x.e.id }, o)] }], 'Devolução registrada'));

  /* ---------- Ajustes ---------- */
  T.ajustes = S => {
    const d = S.d, c = N.cfg(d), med = N.mediasCategoria(d, N.faturaDe(S.hoje, c), 6);
    const ed = (r, x, f) => h('li', null, h('div', { class: 'd' }, r), h('button', { class: 'lk', onclick: f }, x));
    const muda = (tit, cs) => UI.form(tit, cs, o => App.gravar([{ tabela: 'config', linhas: Object.entries(o).map(([id, x]) => ({ id, valor: x === '' ? '' : String(x) })).concat(cs[0].n === 'fechamento' ? [{ id: 'fechamento_confirmado', valor: 'sim' }] : []) }], 'Ajuste salvo'));
    const cats = d.categorias.filter(x => x.nome !== 'A classificar').sort((a, b) => a.ordem - b.ordem);
    return [h('div', { class: 'topo' }, h('h1', null, 'Ajustes')),
      h('section', { class: 'bloco' }, h('ul', { class: 'lista' },
        ed('Fechamento e vencimento do cartão', `Fecha dia ${c.fechamento}, vence dia ${c.vencimento}`, () => muda('Datas do cartão', [{ n: 'fechamento', r: 'Dia em que fecha', t: 'num', min: 1, max: 31, v: c.fechamento, par: 1 }, { n: 'vencimento', r: 'Dia em que vence', t: 'num', min: 1, max: 31, v: c.vencimento, par: 1 }])),
        ed('Quanto quero guardar por mês', c.meta ? v(c.meta) : 'Definir', () => muda('Meta de economia', [{ n: 'meta_economia', r: 'Valor por mês', t: 'valor', v: c.meta || '', req: false }])))),
      UI.bloco('Categorias e limites', h('button', { class: 'lk', onclick: () => T.limites(S, cats, med) }, 'Definir limites'),
        h('ul', { class: 'lista' }, cats.map(x => h('li', null, h('div', { class: 'd' }, h('button', { class: 'linha', onclick: () => T.categoria(S, x) }, x.nome), h('div', { class: 'sub' }, 'Média de seis meses ', v(med[x.nome] || 0))), x.limite ? v(x.limite) : h('span', { class: 'sub' }, 'Sem limite')))),
        h('button', { class: 'lk', onclick: () => T.categoria(S) }, 'Adicionar categoria')),
      UI.bloco('Sessão', null, h('p', { class: 'sub' }, 'O aplicativo se bloqueia sozinho depois de 15 minutos parado. Nada fica guardado neste aparelho.'), h('div', { class: 'acoes', estilo: { 'justify-content': 'flex-start', 'margin-top': '14px' } }, h('button', { class: 'bt sec', onclick: App.novaSenha }, 'Trocar senha'), h('button', { class: 'bt sec', onclick: () => App.bloquear() }, 'Bloquear agora')))];
  };
  T.limites = (S, cats, med) => UI.form('Limites por mês', cats.map(x => ({ n: x.id, r: x.nome, t: 'valor', v: x.limite, req: false, dica: med[x.nome] ? 'Média de seis meses: ' + rs(med[x.nome]) : null })), o => {
    const linhas = cats.filter(x => (x.limite || '') !== o[x.id]).map(x => Object.assign({}, x, { limite: o[x.id] })); if (linhas.length) App.gravar([{ tabela: 'categorias', linhas }], 'Limites salvos');
  }, { texto: 'Deixe em branco as categorias que não quer limitar.' });
  T.categoria = (S, x) => UI.form(x ? 'Editar categoria' : 'Nova categoria', [{ n: 'nome', r: 'Nome', t: 'texto', v: x && x.nome }, { n: 'limite', r: 'Limite por mês', t: 'valor', v: x && x.limite, req: false }], o => {
    const d = S.d; if (d.categorias.some(c => c.nome === o.nome && c !== x)) throw new Error('Já existe uma categoria com esse nome.');
    const ops = [{ tabela: 'categorias', linhas: [Object.assign({ id: UI.uid(), ordem: d.categorias.length + 1 }, x, o)] }];
    if (x && x.nome !== o.nome) ['lancamentos', 'mensal', 'fixos'].forEach(t => { const ls = d[t].filter(l => l.categoria === x.nome).map(l => Object.assign({}, l, { categoria: o.nome })); for (let i = 0; i < ls.length; i += 900) ops.push({ tabela: t, linhas: ls.slice(i, i + 900) }); });
    App.gravar(ops, 'Categoria salva');
  });

  /* ---------- Mais (só no celular) ---------- */
  T.mais = S => {
    const it = (t, sub, f) => h('li', null, h('button', { class: 'linha cheia', onclick: f }, t, h('div', { class: 'sub' }, sub)));
    const p = N.patrimonio(S.d).pop(), dev = N.soma(S.d.emprestimos.map(e => Math.max(0, N.saldoEmprestimo(S.d, e).falta)));
    return [h('div', { class: 'topo' }, h('h1', null, 'Mais')), h('ul', { class: 'lista' },
      it('Patrimônio', p ? v(p.total) : 'Informe os saldos das suas contas', () => App.ir('patrimonio')),
      it('Empréstimos', [v(dev), ' a receber'], () => App.ir('emprestimos')),
      it('Ajustes', 'Cartão, categorias e limites', () => App.ir('ajustes')),
      !App.instalado() && it('Instalar no celular', 'Abre em tela cheia, com ícone próprio', App.instalar),
      it('Atualizar dados', 'Busca o que mudou na planilha', App.atualizar),
      it('Bloquear agora', 'Pede a senha de novo', () => App.bloquear()))];
  };

  window.T = T;
})();
