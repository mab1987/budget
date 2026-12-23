/* Conversa com o Apps Script. O token fica só na memória desta aba. */
(function () {
  'use strict';
  const API = { token: null, demo: false };
  const cfg = window.CONFIG || {};
  API.configurado = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(cfg.URL_API || '');

  async function pedir(corpo, livre) {
    if (API.demo) { await new Promise(r => setTimeout(r, 150)); return corpo.acao === 'carregar' ? { ok: true, dados: window.DEMO() } : { ok: true }; }
    if (!livre && !API.token) throw Object.assign(new Error('login'), { tipo: 'login' });
    let r;
    try {
      // text/plain evita a verificação prévia de CORS, que o Apps Script não responde.
      const resp = await fetch(cfg.URL_API, { method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign(livre ? {} : { token: API.token }, corpo)) });
      r = await resp.json();
    } catch (e) { throw Object.assign(new Error('rede'), { tipo: 'rede' }); }
    if (r && r.ok) return r;
    if (r && r.erro === 'login') API.token = null;
    throw Object.assign(new Error((r && r.detalhe) || 'erro'), { tipo: (r && r.erro) || 'servidor', minutos: r && r.minutos });
  }
  async function abrir(corpo) { const r = await pedir(corpo, true); API.token = r.token; }
  API.entrar = (usuario, senha) => abrir({ acao: 'entrar', usuario, senha });
  API.trocarSenha = (usuario, senha, nova) => API.demo ? pedir({}) : abrir({ acao: 'trocarSenha', usuario, senha, nova });
  API.sair = () => { const t = API.token; API.token = null; if (t && !API.demo) pedir({ acao: 'sair', token: t }, true).catch(() => {}); };
  API.carregar = () => pedir({ acao: 'carregar' }).then(r => r.dados);
  API.gravar = ops => pedir({ acao: 'gravar', ops });
  window.API = API;
})();
