/* Dados inventados para a demonstração. */
window.DEMO = function () {
  'use strict';
  let sem = 7; const al = () => (sem = (sem * 16807) % 2147483647) / 2147483647, ent = (a, b) => N.r2(a + al() * (b - a));
  const hoje = N.iso(new Date()), mes = hoje.slice(0, 7), d = { lancamentos: [], mensal: [], fixos: [], ativos: [], saldos: [], emprestimos: [], devolucoes: [], categorias: [], config: [], fechamentos: [], excluidos: [] };
  const lim = { Mercado: 900, 'Restaurantes e delivery': 700, Transporte: 250 };
  ['Mercado', 'Restaurantes e delivery', 'Transporte', 'Carro e moto', 'Saúde', 'Casa e contas', 'Assinaturas', 'Lazer', 'Viagens', 'Compras', 'Cuidados pessoais', 'Família e presentes', 'Educação e trabalho', 'Outros', 'A classificar'].forEach((n, i) => d.categorias.push({ id: 'c' + i, nome: n, limite: lim[n] || '', ordem: i + 1 }));
  d.config.push({ id: 'fechamento', valor: '3' }, { id: 'vencimento', valor: '10' }, { id: 'meta_economia', valor: '800' }, { id: 'fechamento_confirmado', valor: 'sim' }, { id: 'lembrete_fechamento', valor: 'sim' }, { id: 'lembrete_saldos', valor: 'sim' });
  const cfg = N.cfg(d), ab = N.faturaDe(hoje, cfg), ini = N.mesSoma(mes, -14);
  [['aluguel', 'conta', 'Aluguel', 1450, 'Casa e contas', 5], ['luz', 'conta', 'Energia', 180, 'Casa e contas', 25], ['net', 'conta', 'Internet', 110, 'Casa e contas', 28], ['video', 'assinatura', 'Streaming de vídeo', 39.9, 'Assinaturas', ''], ['musica', 'assinatura', 'Streaming de música', 21.9, 'Assinaturas', ''], ['sal', 'renda', 'Salário', 6200, '', 1]].forEach(f => d.fixos.push({ id: f[0], tipo: f[1], descricao: f[2], valor: f[3], categoria: f[4], dia: f[5], inicio: ini, fim: '', ativo: 'sim', variavel: f[0] === 'luz' ? 'sim' : '' }));
  const G = [['Supermercado', 'Mercado', 80, 260, 4], ['Feira', 'Mercado', 25, 70, 2], ['Almoço', 'Restaurantes e delivery', 28, 65, 6], ['Pizzaria', 'Restaurantes e delivery', 60, 110, 1], ['Aplicativo de transporte', 'Transporte', 12, 34, 6], ['Farmácia', 'Saúde', 18, 90, 2], ['Cinema', 'Lazer', 30, 80, 1], ['Livraria', 'Educação e trabalho', 40, 110, 1], ['Academia', 'Cuidados pessoais', 99.9, 99.9, 1]];
  let n = 0; const poe = o => d.lancamentos.push(Object.assign({ id: 'd' + (++n), data: '', fatura: '', parcela: '', parcelas: '', grupo: '', origem: 'demo', obs: '' }, o));
  for (let i = 14; i >= 0; i--) {
    const f = N.mesSoma(ab, -i), corte = N.fechamentoDe(N.mesSoma(f, -1), cfg);
    G.forEach(g => { for (let k = 0; k < g[4]; k++) { const x = new Date(corte + 'T12:00'); x.setDate(x.getDate() + Math.floor(al() * 28)); const q = N.iso(x); if (q <= hoje) poe({ data: q, fatura: N.faturaDe(q, cfg), descricao: g[0], valor: ent(g[2], g[3]), categoria: g[1], forma: 'cartao' }); } });
    d.fixos.forEach(x => { if (x.tipo === 'assinatura') poe({ id: 'fx_' + x.id + '_' + f, fatura: f, descricao: x.descricao, valor: x.valor, categoria: x.categoria, forma: 'cartao' }); });
    const m = N.mesSoma(mes, -i);
    d.fixos.forEach(x => { if (x.tipo !== 'assinatura') { const vc = N.dataNoMes(m, x.dia); d.mensal.push({ id: 'fx_' + x.id + '_' + m, mes: m, tipo: x.tipo, descricao: x.descricao, valor: x.valor, categoria: x.categoria, vencimento: vc, pago: vc < hoje ? 'sim' : '', fixo: x.id, origem: 'demo', obs: '', estimado: x.variavel && vc >= hoje ? 'sim' : '' }); } });
    if (m + '-08' <= hoje) poe({ data: m + '-08', descricao: 'Diarista', valor: 160, categoria: 'Casa e contas', forma: 'pix' });
  }
  for (let i = 1; i <= 6; i++) poe({ data: N.mesSoma(ab, -2) + '-15', fatura: N.mesSoma(ab, i - 2), descricao: 'Geladeira', valor: 415, categoria: 'Compras', forma: 'cartao', parcela: i, parcelas: 6, grupo: 'gel' });
  d.ativos.push({ id: 'pou', banco: 'Banco A', nome: 'Poupança', no_total: 'sim', ordem: 1, ativo: 'sim', paga: 'sim' }, { id: 'cdb', banco: 'Banco B', nome: 'CDB', no_total: 'sim', ordem: 2, ativo: 'sim' });
  let a = 8200, b = 15000;
  for (let i = 14; i >= 0; i--) { const m = N.mesSoma(mes, -i), ap = ent(200, 600); a = N.r2(a * 1.006); b = N.r2(b * 1.009 + ap); d.saldos.push({ id: m + '_pou', mes: m, ativo: 'pou', valor: a, aporte: 0 }, { id: m + '_cdb', mes: m, ativo: 'cdb', valor: b, aporte: ap }); }
  d.emprestimos.push({ id: 'e1', pessoa: 'Primo', descricao: 'Conserto do celular', data: N.mesSoma(mes, -3) + '-12', valor: 600, parcelas: 6 });
  d.devolucoes.push({ id: 'v1', emprestimo: 'e1', data: N.mesSoma(mes, -2) + '-12', valor: 100 }, { id: 'v2', emprestimo: 'e1', data: N.mesSoma(mes, -1) + '-12', valor: 100 });
  return d;
};
