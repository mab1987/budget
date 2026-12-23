(function () {
  'use strict';
  const { h } = UI, raiz = document.getElementById('app');
  // Impede que outro site abra o aplicativo dentro de uma moldura para enganar cliques.
  if (window.top !== window.self) { raiz.textContent = 'Abra este aplicativo diretamente no navegador.'; return; }

  const S = { d: null, tela: 'mes', mes: '', fatura: '', hoje: '', busca: '', fcat: '' }, App = {}, fila = [];
  let enviando = false, parado = Date.now();
  const TELAS = [['mes', 'Mês'], ['cartao', 'Gastos'], ['contas', 'Contas'], ['patrimonio', 'Saldos'], ['emprestimos', 'Emprést.'], ['ajustes', 'Ajustes']];
  const LONGO = { emprestimos: 'Empréstimos', patrimonio: 'Patrimônio' };

  /* ---------- dados locais ---------- */
  const NUM = { valor: 1, aporte: 1, limite: 1, parcela: 1, parcelas: 1, ordem: 1, dia: 1 };
  function arruma(d) {
    d.fechamentos = d.fechamentos || [];
    Object.keys(d).forEach(t => { if (t !== 'excluidos') d[t].forEach(l => { for (const k in l) { if (t === 'config' || !NUM[k]) l[k] = String(l[k]); else if (l[k] !== '') l[k] = Number(l[k]) || 0; } }); });
    d.categorias.sort((a, b) => a.ordem - b.ordem); return d;
  }
  function aplica(ops) {
    ops.forEach(op => {
      const t = S.d[op.tabela];
      (op.linhas || []).forEach(l => { const i = t.findIndex(x => x.id === l.id); if (i < 0) t.push(l); else if (!op.seNovo) t[i] = l; });
      if (op.excluir) { const f = new Set(op.excluir); S.d[op.tabela] = t.filter(x => !f.has(x.id)); S.d.excluidos.push(...op.excluir.filter(x => x.startsWith('fx_'))); }
    });
  }
  App.gravar = (ops, msg) => {
    aplica(ops); App.render(); fila.push({ ops, msg }); envia();
  };
  async function envia() {
    if (enviando || !fila.length) return; enviando = true;
    try { while (fila.length) { const f = fila[0]; await API.gravar(f.ops); fila.shift(); if (f.msg) UI.toast(f.msg); } }
    catch (e) {
      if (e.tipo === 'login') entrada('Sua sessão terminou. Entre de novo para concluir o que ficou pendente.');
      else if (e.tipo === 'dados' || e.tipo === 'pedido') { fila.shift(); UI.toast('Não foi salvo: ' + e.message + '.', 'Recarregar', carregar); }
      else UI.toast('Ainda não foi salvo. Confira a internet.', 'Tentar de novo', envia);
    } finally { enviando = false; }
  }
  window.addEventListener('beforeunload', e => { if (fila.length) e.preventDefault(); });
  App.abrirMes = () => { const ops = N.instancias(S.d, S.hoje); if (ops.length) App.gravar(ops); };

  /* ---------- telas ---------- */
  App.ir = (t, volta) => {
    if (!volta && t !== S.tela) history.pushState({ tela: t }, '');
    S.tela = t; if (t !== 'cartao') { S.fcat = ''; S.busca = ''; } App.render(); window.scrollTo(0, 0);
  };
  // O botão Voltar do celular fecha a janela aberta ou retorna à tela anterior.
  window.addEventListener('popstate', e => {
    if (!S.d) return;
    const dl = document.querySelector('dialog');
    if (dl) { dl.close(); dl.remove(); history.pushState({ tela: S.tela }, ''); return; }
    App.ir((e.state && e.state.tela) || 'mes', true);
  });
  App.render = () => {
    if (!S.d) return; document.getElementById('dica').hidden = true;
    const y = window.scrollY, oc = document.body.classList.contains('oculto'), cel = innerWidth <= 820, np = N.pendencias(S.d, S.hoje).length;
    if (!API.demo) { Avisar.guardar(N.agenda(S.d, S.hoje)); if (navigator.setAppBadge) (np ? navigator.setAppBadge(np) : navigator.clearAppBadge()).catch(() => {}); }
    const troca = () => { document.body.classList.toggle('oculto'); App.render(); };
    raiz.replaceChildren(h('div', { class: 'quadro' },
      cel ? h('nav', { class: 'menu', 'aria-label': 'Telas' }, [['mes', 'Mês'], ['cartao', 'Gastos'], ['lancar', 'Lançar'], ['contas', 'Contas'], ['mais', 'Mais']].map(([k, r]) => k === 'lancar' ? h('button', { class: 'soma', onclick: () => T.lancar(S) }, UI.icone('lancar'), r)
        : h('button', { 'aria-current': S.tela === k || (k === 'mais' && ['patrimonio', 'emprestimos', 'ajustes'].includes(S.tela)) ? 'page' : null, onclick: () => App.ir(k) }, UI.icone(k === 'mais' ? 'menu' : k), r)))
      : h('nav', { class: 'menu', 'aria-label': 'Telas' }, h('div', { class: 'nome' }, 'Finanças'), TELAS.slice(0, 5).map(([k, r]) => h('button', { 'aria-current': S.tela === k ? 'page' : null, onclick: () => App.ir(k) }, LONGO[k] || r)),
        h('div', { class: 'fim' }, h('button', { class: 'comconta', onclick: () => T.pendencias(S) }, 'Pendências', np > 0 && h('span', { class: 'conta' }, np)), h('button', { 'aria-current': S.tela === 'ajustes' ? 'page' : null, onclick: () => App.ir('ajustes') }, 'Ajustes'), h('button', { onclick: troca }, oc ? 'Mostrar valores' : 'Ocultar valores'))),
      h('main', null, cel && h('button', { class: 'ico olho sino', 'aria-label': np ? `${np} pendências` : 'Nenhuma pendência', onclick: () => T.pendencias(S) }, UI.icone('sino'), np > 0 && h('span', { class: 'conta' }, np)), cel && h('button', { class: 'ico olho', 'aria-label': oc ? 'Mostrar valores' : 'Ocultar valores', onclick: troca }, UI.icone(oc ? 'ocultar' : 'ver')), API.demo && h('p', { class: 'faixa-demo' }, 'Demonstração com dados inventados. Nada do que você fizer aqui é salvo. ', h('button', { class: 'lk', onclick: () => location.reload() }, 'Sair')), T[S.tela](S)),
      !cel && h('button', { class: 'bt lancar', onclick: () => T.lancar(S) }, 'Lançar gasto')));
    window.scrollTo(0, y);
  };

  /* ---------- entrada ---------- */
  function entrada(msg) {
    document.querySelectorAll('dialog').forEach(d => d.remove());
    if (!msg && API.configurado && !navigator.onLine) msg = 'Sem internet. O aplicativo precisa de conexão para buscar e salvar seus dados.';
    const bt = h('div', { class: 'caixa' }), aviso = h('p', { class: msg ? 'erro' : 'sub', role: 'alert' }, msg || (API.configurado ? 'Entre com seu usuário e senha.' : 'Falta preencher o arquivo js/config.js. Enquanto isso, dá para conhecer o aplicativo pela demonstração.'));
    raiz.replaceChildren(h('div', { class: 'porta' }, h('div', { class: 'cor', 'aria-hidden': 'true' }, [['#8794F8', 100], ['#E09A4A', 62], ['#3DBBA7', 34]].map(([c, w]) => h('i', { estilo: { background: c, width: w + '%' } }))),
      h('div', { class: 'txt' }, h('h1', null, 'Finanças'), aviso, bt, h('button', { class: 'lk', onclick: () => { API.demo = true; fila.length = 0; carregar(); } }, 'Ver demonstração'), !App.instalado() && h('button', { class: 'bt sec', onclick: App.instalar }, 'Instalar no celular'))));
    if (API.configurado) acesso(bt, aviso);
  }
  const motivo = e => ({ login: 'Usuário ou senha incorretos.', espera: `Muitas tentativas erradas. Espere ${e.minutos || 1} min e tente de novo.`, rede: 'Não foi possível falar com o servidor. Confira a internet e tente de novo.', dados: e.message + '.' })[e.tipo] || 'O servidor respondeu com erro. Tente de novo em instantes.';
  const campo = (id, r, auto, senha) => h('div', { class: 'campo' }, h('label', { for: id }, r), h('input', { id, name: id, type: senha ? 'password' : 'text', autocomplete: auto, autocapitalize: 'none', spellcheck: 'false', maxlength: 200 }));
  const mostrar = f => h('div', { class: 'campo ck' }, h('input', { type: 'checkbox', id: 'ver', onchange: e => f.querySelectorAll('.sn input').forEach(i => { i.type = e.target.checked ? 'text' : 'password'; }) }), h('label', { for: 'ver' }, 'Mostrar senha'));
  function acesso(cx, aviso) {
    const f = h('form', { class: 'acesso' }), bt = h('button', { class: 'bt' }, 'Entrar');
    f.append(campo('usuario', 'Usuário', 'username'), h('div', { class: 'sn' }, campo('senha', 'Senha', 'current-password', true)), mostrar(f), bt);
    f.addEventListener('submit', async ev => {
      ev.preventDefault(); const u = f.usuario.value.trim(), p = f.senha.value;
      if (!u || !p) { aviso.className = 'erro'; aviso.textContent = 'Preencha usuário e senha.'; return; }
      bt.disabled = true; bt.textContent = 'Entrando…';
      try { await API.entrar(u, p); parado = Date.now(); carregar(); }
      catch (e) {
        if (e.tipo === 'trocar') return criar(cx, aviso, u, p);
        aviso.className = 'erro'; aviso.textContent = motivo(e); bt.disabled = false; bt.textContent = 'Entrar';
      }
    });
    cx.replaceChildren(f);
  }
  // Primeiro acesso, ou depois de um reset pela planilha.
  function criar(cx, aviso, u, p) {
    aviso.className = 'sub'; aviso.textContent = 'Esta é uma senha provisória. Crie agora a sua, com pelo menos 10 caracteres. Uma frase curta funciona bem.';
    const f = h('form', { class: 'acesso' }), bt = h('button', { class: 'bt' }, 'Criar senha e entrar');
    f.append(h('input', { type: 'text', name: 'usuario', autocomplete: 'username', value: u, hidden: true }), h('div', { class: 'sn' }, campo('nova', 'Nova senha', 'new-password', true)), h('div', { class: 'sn' }, campo('repete', 'Repita a nova senha', 'new-password', true)), mostrar(f), bt);
    const erro = t => { aviso.className = 'erro'; aviso.textContent = t; bt.disabled = false; bt.textContent = 'Criar senha e entrar'; };
    f.addEventListener('submit', async ev => {
      ev.preventDefault(); const n = f.nova.value;
      if (n.length < 10) return erro('A nova senha precisa ter pelo menos 10 caracteres.');
      if (n !== f.repete.value) return erro('As duas senhas não são iguais.');
      bt.disabled = true; bt.textContent = 'Criando…';
      try { await API.trocarSenha(u, p, n); parado = Date.now(); carregar(); } catch (e) { erro(motivo(e)); }
    });
    cx.replaceChildren(f); f.nova.focus();
  }
  App.novaSenha = () => {
    const dl = UI.form('Trocar senha', [{ n: 'usuario', r: 'Usuário', t: 'texto' }, { n: 'senha', r: 'Senha atual', t: 'texto', bruto: 1 }, { n: 'nova', r: 'Nova senha', t: 'texto', bruto: 1 }, { n: 'repete', r: 'Repita a nova senha', t: 'texto', bruto: 1 }], o => {
      if (o.nova.length < 10) throw new Error('A nova senha precisa ter pelo menos 10 caracteres.');
      if (o.nova !== o.repete) throw new Error('As duas senhas não são iguais.');
      API.trocarSenha(o.usuario, o.senha, o.nova).then(() => UI.toast('Senha trocada. Os outros aparelhos precisam entrar de novo.'), e => UI.toast('A senha não foi trocada. ' + motivo(e), 'Fechar', () => {}));
    }, { pronto: el => { el.usuario.autocomplete = 'username'; el.senha.type = el.nova.type = el.repete.type = 'password'; el.senha.autocomplete = 'current-password'; el.nova.autocomplete = el.repete.autocomplete = 'new-password'; } });
    return dl;
  };

  async function carregar() {
    // Pendências de antes do login vencer são enviadas antes de reler os dados.
    raiz.replaceChildren(h('p', { class: 'vazio', estilo: { padding: '40px' } }, 'Carregando seus dados…'));
    try {
      while (fila.length) { await API.gravar(fila[0].ops); fila.shift(); }
      const d = arruma(await API.carregar());
      S.d = d; S.hoje = N.iso(new Date());
      if (!S.mes) { S.mes = S.hoje.slice(0, 7); S.fatura = N.faturaDe(S.hoje, N.cfg(d)); }
      if (S.tela === 'mais' && innerWidth > 820) S.tela = 'mes';
      App.render(); App.abrirMes();
      if (!entrou) { entrou = true; history.replaceState({ tela: 'mes' }, '', location.pathname); if (atalho) T.lancar(S); }
    } catch (e) {
      if (e.tipo === 'dados' || e.tipo === 'pedido') { fila.shift(); return carregar(); }
      entrada(e.tipo === 'login' ? 'Sua sessão terminou. Entre de novo.' : motivo(e));
    }
  }

  /* ---------- instalação ---------- */
  let convite = null, entrou = false; const atalho = new URLSearchParams(location.search).get('acao') === 'lancar';
  App.instalado = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); convite = e; });
  window.addEventListener('appinstalled', () => { convite = null; UI.toast('Instalado. Procure o ícone Finanças.'); });
  App.instalar = async () => {
    if (convite) { const c = convite; convite = null; c.prompt(); return; }
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent), passos = ios
      ? ['Abra este endereço no Safari.', 'Toque em Compartilhar, o quadrado com a seta para cima.', 'Escolha Adicionar à Tela de Início.']
      : ['Abra este endereço no Chrome do celular.', 'Toque no menu de três pontos, no canto superior direito.', 'Escolha Instalar aplicativo ou Adicionar à tela inicial.'];
    const dl = h('dialog', { 'aria-label': 'Instalar no celular' }, h('h2', null, 'Instalar no celular'), h('ol', { class: 'passos' }, passos.map(p => h('li', null, p))), h('div', { class: 'acoes' }, h('button', { class: 'bt', onclick: () => { dl.close(); dl.remove(); } }, 'Entendi')));
    dl.addEventListener('cancel', () => setTimeout(() => dl.remove())); document.body.append(dl); dl.showModal();
  };
  App.atualizar = () => { if (fila.length) return UI.toast('Espere terminar de salvar.'); carregar(); };
  // Guarda só as telas, para abrir rápido. Dados financeiros nunca passam por aqui.
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
  window.addEventListener('online', () => { if (!S.d && !API.token && document.querySelector('.porta')) entrada(''); else envia(); });

  App.bloquear = () => {
    if (fila.length) return UI.toast('Espere terminar de salvar.');
    API.sair(); S.d = null;
    if (API.demo) { location.reload(); return; }
    entrada('');
  };
  ['pointerdown', 'keydown', 'scroll'].forEach(e => window.addEventListener(e, () => { if (Date.now() - parado < 9e5) parado = Date.now(); }, { passive: true }));
  const vigia = () => { if (S.d && !API.demo && Date.now() - parado >= 9e5 && !fila.length) { document.querySelectorAll('dialog').forEach(d => d.remove()); App.bloquear(); } };
  setInterval(vigia, 20000); document.addEventListener('visibilitychange', vigia);
  let larg = innerWidth; window.addEventListener('resize', () => { if (Math.abs(innerWidth - larg) > 40) { larg = innerWidth; if (!document.querySelector('dialog')) App.render(); } });

  window.App = App; Avisar.pronto.then(() => { if (S.d) App.render(); }); entrada('');
})();
