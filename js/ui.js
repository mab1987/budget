/* Peças de tela. Nenhum dado vira HTML: tudo entra como texto. */
(function () {
  'use strict';
  const UI = {}, NS = 'http://www.w3.org/2000/svg';
  function montar(el, attrs, filhos) {
    for (const k in attrs || {}) {
      const v = attrs[k];
      if (v === null || v === undefined || v === false) continue;
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'estilo') for (const p in v) el.style.setProperty(p, v[p]);
      else if (k === 'value' || k === 'checked' || k === 'disabled') el[k] = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    filhos.flat(3).forEach(f => { if (f !== null && f !== undefined && f !== false) el.append(f.nodeType ? f : document.createTextNode(String(f))); });
    return el;
  }
  const h = UI.h = (tag, attrs, ...f) => montar(document.createElement(tag), attrs, f);
  const s = UI.s = (tag, attrs, ...f) => montar(document.createElementNS(NS, tag), attrs, f);

  const fmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  UI.rs = x => fmt.format(x || 0).replace(/\u00a0/g, ' ');
  UI.v = (x, cls) => h('span', { class: 'v ' + (cls || '') }, UI.rs(x));
  UI.pct = x => (x * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1, minimumFractionDigits: 1 }) + '%';
  const M = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  UI.mes = m => M[Number(m.slice(5)) - 1];
  UI.mesAno = m => UI.mes(m) + ' de ' + m.slice(0, 4);
  UI.mesCurto = m => UI.mes(m).slice(0, 3) + '/' + m.slice(2, 4);
  UI.cap = t => t.charAt(0).toUpperCase() + t.slice(1);
  UI.dia = d => d ? d.slice(8) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4) : '';
  UI.uid = () => crypto.randomUUID();
  UI.lerValor = t => {
    t = String(t).replace(/[R$\s]/g, '');
    if (!/^-?[\d.,]+$/.test(t)) return NaN;
    if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
    else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
    return N.r2(Number(t));
  };
  UI.escreverValor = x => x === '' || x === undefined || x === null ? '' : Number(x).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false });

  let tt;
  UI.toast = (texto, acao, fn) => {
    const t = document.getElementById('toast'); clearTimeout(tt);
    t.replaceChildren(texto); if (acao) t.append(h('button', { onclick: () => { t.className = ''; fn(); } }, acao));
    t.className = 'on'; if (!acao) tt = setTimeout(() => { t.className = ''; }, 3200);
  };

  UI.bloco = (titulo, extra, ...f) => h('section', { class: 'bloco' }, titulo && h('header', null, h('h2', null, titulo), extra), f);
  UI.passo = (mes, muda, titulo) => h('div', { class: 'passo' },
    h('button', { class: 'ico', 'aria-label': 'Mês anterior', onclick: () => muda(N.mesSoma(mes, -1)) }, '‹'),
    h('h1', null, titulo || UI.cap(UI.mesAno(mes))),
    h('button', { class: 'ico', 'aria-label': 'Próximo mês', onclick: () => muda(N.mesSoma(mes, 1)) }, '›'));

  /* Formulário em janela. campos: {n,r,t,v,op,req,dica,lista,par} */
  UI.form = (titulo, campos, salvar, op) => {
    op = op || {};
    const el = {}, cx = {}, msg = h('p', { class: 'erro', role: 'alert', hidden: true });
    const dlg = h('dialog', { 'aria-label': titulo });
    const monta = c => {
      const id = 'c_' + c.n, req = c.req !== false;
      let i;
      if (c.t === 'sel') { i = h('select', { id, name: c.n }, c.op.map(o => h('option', { value: Array.isArray(o) ? o[0] : o }, Array.isArray(o) ? o[1] : o))); i.value = c.v === undefined ? i.options[0] && i.options[0].value : c.v; }
      else if (c.t === 'check') i = h('input', { id, type: 'checkbox', checked: !!c.v });
      else i = h('input', { id, name: c.n, type: { data: 'date', mes: 'month' }[c.t] || 'text', inputmode: { valor: 'decimal', num: 'numeric' }[c.t], autocomplete: 'off', maxlength: c.t === 'texto' ? 200 : null, value: c.t === 'valor' ? UI.escreverValor(c.v) : (c.v === undefined ? '' : String(c.v)), placeholder: c.t === 'valor' ? '0,00' : (c.t === 'mes' ? 'aaaa-mm' : null), list: c.lista ? id + 'l' : null });
      el[c.n] = i;
      const r = h('label', { for: id }, c.r + (req || c.t === 'check' || c.t === 'sel' ? '' : ' (opcional)'));
      return cx[c.n] = h('div', { class: 'campo' + (c.t === 'check' ? ' ck' : '') }, c.t === 'check' ? [i, r] : [r, i], c.lista && h('datalist', { id: id + 'l' }, c.lista.map(o => h('option', { value: o }))), c.dica && h('span', { class: 'aj' }, c.dica));
    };
    const nos = []; let par = null, mais = null;
    campos.forEach(c => { const n = monta(c); if (c.mais) { if (!mais) nos.push(mais = h('details', { class: 'mais' }, h('summary', null, op.mais))); mais.append(n); } else if (c.par) { if (!par) nos.push(par = h('div', { class: 'par' })); par.append(n); if (par.children.length === 2) par = null; } else { par = null; nos.push(n); } });
    const fechar = () => { dlg.close(); dlg.remove(); };
    const enviar = ev => {
      ev.preventDefault(); const o = {};
      try {
        campos.forEach(c => {
          if (cx[c.n].hidden) return;
          const i = el[c.n]; let v = c.t === 'check' ? i.checked : c.bruto ? i.value : i.value.trim();
          const falha = t => { if (c.mais) mais.open = true; i.focus(); throw new Error(t); };
          if (v === '' && c.req !== false && c.t !== 'check') falha('Preencha “' + c.r + '”.');
          if (v !== '' && c.t === 'valor') { v = UI.lerValor(v); if (!isFinite(v)) falha('“' + c.r + '” precisa ser um valor, como 1.250,90.'); if (v <= 0 && !c.neg) falha('“' + c.r + '” precisa ser maior que zero.'); }
          if (v !== '' && c.t === 'num') { v = Number(v); if (!Number.isInteger(v) || v < (c.min || 0) || v > (c.max || 9999)) falha('“' + c.r + '” precisa ser um número entre ' + (c.min || 0) + ' e ' + (c.max || 9999) + '.'); }
          if (v !== '' && c.t === 'mes' && !/^20\d\d-(0[1-9]|1[0-2])$/.test(v)) falha('“' + c.r + '” precisa estar no formato 2027-01.');
          if (v !== '' && c.t === 'data' && !/^20\d\d-\d\d-\d\d$/.test(v)) falha('Confira “' + c.r + '”.');
          o[c.n] = v;
        });
        if (salvar(o, el) === false) return;
        fechar();
      } catch (e) { msg.textContent = e.message; msg.hidden = false; }
    };
    dlg.append(h('h2', null, titulo), h('form', { onsubmit: enviar, novalidate: true }, op.texto && h('p', { class: 'sub' }, op.texto), nos, msg,
      h('div', { class: 'acoes' }, (op.perigo || []).map(p => h('button', { type: 'button', class: 'bt per', onclick: () => { fechar(); p[1](); } }, p[0])),
        h('button', { type: 'button', class: 'bt sec', onclick: fechar }, 'Cancelar'), h('button', { class: 'bt' }, op.botao || 'Salvar'))));
    dlg.addEventListener('cancel', () => setTimeout(() => dlg.remove()));
    document.body.append(dlg); dlg.showModal();
    if (op.pronto) op.pronto(el, cx, dlg);
    return dlg;
  };

  const D = {
    mes: 'M4 6h16M4 12h11M4 18h7', cartao: 'M3 6h18v12H3zM3 10h18', contas: 'M4 6l2 2 3-4M4 14l2 2 3-4M13 6h7M13 14h7M4 20h16', menu: 'M5 5h5v5H5zM14 5h5v5h-5zM5 14h5v5H5zM14 14h5v5h-5z', lancar: 'M12 4v16M4 12h16',
    sino: 'M6 17V11a6 6 0 0112 0v6l2 2H4zM10 21h4',
    ver: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 100 6 3 3 0 000-6z', ocultar: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM4 20L20 4'
  };
  UI.icone = n => s('svg', { viewBox: '0 0 24 24', width: 24, height: 24, fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', 'aria-hidden': 'true' }, s('path', { d: D[n] }));

  /* Gráficos */
  const dica = () => document.getElementById('dica');
  function comDica(el, texto) {
    const mostra = (x, y) => { const d = dica(); d.textContent = document.body.classList.contains('oculto') ? 'Valores ocultos' : texto; d.hidden = false; const r = d.getBoundingClientRect(); d.style.left = Math.max(8, Math.min(innerWidth - r.width - 8, x - r.width / 2)) + 'px'; d.style.top = Math.max(8, y - r.height - 14) + 'px'; };
    el.addEventListener('pointermove', e => mostra(e.clientX, e.clientY));
    el.addEventListener('pointerleave', () => { dica().hidden = true; });
    el.addEventListener('focus', () => { const r = el.getBoundingClientRect(); mostra(r.left + r.width / 2, r.top + 20); });
    el.addEventListener('blur', () => { dica().hidden = true; });
    return el;
  }
  const passoBom = m => { const p = Math.pow(10, Math.floor(Math.log10(m || 1))); return [1, 2, 2.5, 5, 10].map(x => x * p).find(x => m / x <= 4) || p * 10; };
  const eixo = x => x >= 1000 ? (x / 1000).toLocaleString('pt-BR') + ' mil' : String(x);
  const LARG = () => Math.min(1000, Math.max(330, Math.min(innerWidth, 1200) - (innerWidth > 820 ? 330 : 36)));

  /* dados: [{r, partes:[{v,cor,nome}], sel, clique, dica}] ; ref: {v,nome} */
  UI.colunas = (dados, ref, alt) => {
    const W = LARG(), H = alt || 240, e = 52, b = 26, t = 26, max = Math.max(1, ref ? ref.v : 0, ...dados.map(d => d.partes.reduce((a, p) => a + p.v, 0)));
    const st = passoBom(max), topo = Math.ceil(max / st) * st, y = v => t + (H - t - b) * (1 - v / topo), bw = (W - e) / dados.length, w = Math.min(24, bw * .62);
    const g = s('svg', { class: 'graf', viewBox: `0 0 ${W} ${H}`, role: 'group' });
    for (let v = 0; v <= topo + 1e-6; v += st) g.append(s('line', { x1: e, x2: W, y1: y(v), y2: y(v), stroke: 'var(--linha)' }), s('text', { x: e - 8, y: y(v) + 4, 'text-anchor': 'end' }, eixo(v)));
    const pula = Math.ceil(46 / bw);
    dados.forEach((d, i) => {
      const x = e + bw * i + (bw - w) / 2; let ac = 0; const ps = d.partes.filter(p => p.v > 0);
      ps.forEach((p, j) => {
        const y0 = y(ac), y1 = y(ac += p.v), fim = j === ps.length - 1, base = y0 - (j ? 2 : 0), alt = Math.max(1, base - y1), r = fim ? Math.min(4, alt) : 0;
        g.append(s('path', { d: `M${x} ${base}V${y1 + r}Q${x} ${y1} ${x + r} ${y1}H${x + w - r}Q${x + w} ${y1} ${x + w} ${y1 + r}V${base}Z`, fill: p.cor, opacity: d.sel === false ? .45 : 1 }));
      });
      if ((dados.length - 1 - i) % pula === 0) g.append(s('text', { x: x + w / 2, y: H - 6, 'text-anchor': 'middle' }, d.r));
      g.append(comDica(s('rect', { class: 'alvo', x: e + bw * i, y: t, width: bw, height: H - t - b, tabindex: 0, role: d.clique ? 'button' : 'img', 'aria-label': d.dica.replace(/\n/g, ', '), onclick: d.clique, onkeydown: ev => { if (ev.key === 'Enter' && d.clique) d.clique(); } }), d.dica));
    });
    if (ref && ref.v) g.insertBefore(s('g', null, s('line', { x1: e, x2: W, y1: y(ref.v), y2: y(ref.v), stroke: 'var(--tinta2)', 'stroke-width': 1.5, 'stroke-dasharray': '6 4' }), s('text', { x: W, y: 11, 'text-anchor': 'end', class: 'v' }, ref.nome)), g.querySelector('.alvo'));
    return g;
  };
  UI.linha = (dados, alt) => {
    const W = LARG(), H = alt || 260, e = 58, b = 26, t = 26, d = 14, max = Math.max(...dados.map(x => x.v)), st = passoBom(max), topo = Math.ceil(max / st) * st;
    const y = v => t + (H - t - b) * (1 - v / topo), x = i => e + (W - e - d) * (dados.length > 1 ? i / (dados.length - 1) : 1);
    const g = s('svg', { class: 'graf', viewBox: `0 0 ${W} ${H}`, role: 'group' });
    for (let v = 0; v <= topo + 1e-6; v += st) g.append(s('line', { x1: e, x2: W, y1: y(v), y2: y(v), stroke: 'var(--linha)' }), s('text', { x: e - 8, y: y(v) + 4, 'text-anchor': 'end' }, eixo(v)));
    const p = dados.map((q, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(q.v).toFixed(1)).join('');
    g.append(s('path', { d: p + `L${x(dados.length - 1)} ${y(0)}L${x(0)} ${y(0)}Z`, fill: 'var(--cartao)', opacity: .1 }), s('path', { d: p, fill: 'none', stroke: 'var(--cartao)', 'stroke-width': 2, 'stroke-linejoin': 'round' }));
    const u = dados.length - 1, pt = s('circle', { r: 5, cx: x(u), cy: y(dados[u].v), fill: 'var(--cartao)', stroke: 'var(--papel)', 'stroke-width': 2 });
    dados.forEach((q, i) => { if (q.r.startsWith('jan')) g.append(s('text', { x: x(i), y: H - 6, 'text-anchor': i > u - 2 ? 'end' : 'middle' }, q.r.replace('jan/', '20'))); });
    g.append(pt);
    const lw = (W - e - d) / Math.max(1, u);
    dados.forEach((q, i) => {
      const a = comDica(s('rect', { class: 'alvo', x: x(i) - lw / 2, y: t, width: lw, height: H - t - b, tabindex: i === u ? 0 : -1, role: 'img', 'aria-label': q.dica.replace(/\n/g, ', ') }), q.dica);
      const vai = () => { pt.setAttribute('cx', x(i)); pt.setAttribute('cy', y(q.v)); };
      a.addEventListener('pointermove', vai); a.addEventListener('focus', vai); g.append(a);
    });
    return g;
  };
  /* Área empilhada. c: {meses, series:[{nome,cor,v}]}, pct: mostra participação */
  UI.area = (c, pct) => {
    const W = LARG(), H = 300, e = 58, b = 26, t = 14, n = c.meses.length, tot = c.meses.map((_, i) => c.series.reduce((a, s) => a + s.v[i], 0)), max = pct ? 1 : Math.max(1, ...tot);
    const st = pct ? .25 : passoBom(max), topo = pct ? 1 : Math.ceil(max / st) * st, y = v => t + (H - t - b) * (1 - v / topo), x = i => e + (W - e - 4) * (n > 1 ? i / (n - 1) : 1);
    const g = s('svg', { class: 'graf', viewBox: `0 0 ${W} ${H}`, role: 'group' }), base = c.meses.map(() => 0);
    for (let v = 0; v <= topo + 1e-6; v += st) g.append(s('line', { x1: e, x2: W, y1: y(v), y2: y(v), stroke: 'var(--linha)' }), s('text', { x: e - 8, y: y(v) + 4, 'text-anchor': 'end' }, pct ? Math.round(v * 100) + '%' : eixo(v)));
    c.series.forEach(q => {
      const de = base.slice(); q.v.forEach((v, i) => { base[i] += pct ? (tot[i] ? v / tot[i] : 0) : v; });
      const cima = base.map((v, i) => `${x(i).toFixed(1)} ${y(v).toFixed(1)}`), baixo = de.map((v, i) => `${x(i).toFixed(1)} ${y(v).toFixed(1)}`).reverse();
      g.append(s('path', { d: 'M' + cima.concat(baixo).join('L') + 'Z', fill: `var(--${q.cor})`, stroke: 'var(--papel)', 'stroke-width': 1.5, 'stroke-linejoin': 'round' }));
    });
    let livre = -99; c.meses.forEach((m, i) => { if ((n > 18 ? m.endsWith('-01') : i % Math.ceil(n / 6) === 0) && x(i) - livre > 46) { livre = x(i); g.append(s('text', { x: x(i), y: H - 6, 'text-anchor': i > n - 2 ? 'end' : 'middle' }, n > 18 ? m.slice(0, 4) : UI.mesCurto(m))); } });
    const guia = s('line', { y1: t, y2: H - b, stroke: 'var(--tinta)', 'stroke-width': 1, visibility: 'hidden' }); g.append(guia);
    const lw = (W - e) / Math.max(1, n - 1);
    c.meses.forEach((m, i) => {
      const txt = `1º de ${UI.mes(m)} de ${m.slice(0, 4)}\nTotal ${UI.rs(tot[i])}\n` + [...c.series].reverse().filter(q => q.v[i]).map(q => `${q.nome}: ${UI.rs(q.v[i])} (${UI.pct(q.v[i] / tot[i])})`).join('\n');
      const a = comDica(s('rect', { class: 'alvo', x: Math.max(e, x(i) - lw / 2), y: t, width: lw, height: H - t - b, tabindex: i === n - 1 ? 0 : -1, role: 'img', 'aria-label': txt.replace(/\n/g, ', ') }), txt);
      const vai = () => { guia.setAttribute('x1', x(i)); guia.setAttribute('x2', x(i)); guia.setAttribute('visibility', 'visible'); };
      a.addEventListener('pointermove', vai); a.addEventListener('focus', vai); a.addEventListener('pointerleave', () => guia.setAttribute('visibility', 'hidden')); g.append(a);
    });
    return g;
  };
  // Linha pequena, só a forma. O texto ao lado traz os números.
  UI.mini = (vs, cor) => {
    const W = 150, H = 44, mx = Math.max(...vs), mn = Math.min(...vs), y = v => 5 + (H - 10) * (1 - (mx === mn ? .5 : (v - mn) / (mx - mn))), x = i => 5 + (W - 10) * (vs.length > 1 ? i / (vs.length - 1) : 1), u = vs.length - 1;
    return s('svg', { class: 'mini', viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' }, s('path', { d: vs.map((v, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1)).join(''), fill: 'none', stroke: `var(--${cor})`, 'stroke-width': 2, 'stroke-linejoin': 'round' }), s('circle', { cx: x(u), cy: y(vs[u]), r: 4, fill: `var(--${cor})` }));
  };
  UI.escolha = (rotulo, ops, atual, muda) => h('div', { class: 'escolha', role: 'group', 'aria-label': rotulo }, ops.map(([k, r]) => h('button', { type: 'button', 'aria-pressed': String(k === atual), onclick: () => muda(k) }, r)));
  UI.chave = (rotulo, sub, ligado, muda) => h('li', null, h('label', { class: 'd chave' }, rotulo, h('div', { class: 'sub' }, sub)), h('input', { type: 'checkbox', role: 'switch', class: 'chave', 'aria-label': rotulo, checked: ligado, onchange: e => muda(e.target.checked) }));

  window.UI = UI;
})();
