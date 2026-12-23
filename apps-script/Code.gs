/**
 * Backend do aplicativo de finanças.
 *
 * Regra principal: nenhum dado é lido nem gravado sem uma sessão válida, e só
 * existe sessão depois do usuário e da senha conferidos com a aba "acesso".
 */

// Campos novos entram sempre no fim da lista, para não deslocar as colunas que já existem.
var FORMAS = ['', 'pix', 'debito', 'boleto', 'cartao', 'dinheiro'];
var TABELAS = {
  lancamentos: { id: 'id', data: 'data?', fatura: 'mes?', descricao: 'texto', valor: 'valor', categoria: 'texto?', forma: ['cartao', 'pix'], parcela: 'int?', parcelas: 'int?', grupo: 'id?', origem: 'texto?', obs: 'texto?', excluido: 'sistema', conta: 'id?', estimado: 'sim' },
  mensal: { id: 'id', mes: 'mes', tipo: ['conta', 'renda'], descricao: 'texto', valor: 'valor', categoria: 'texto?', vencimento: 'data?', pago: 'sim', fixo: 'id?', origem: 'texto?', obs: 'texto?', excluido: 'sistema', estimado: 'sim', pago_em: 'data?', pago_forma: FORMAS, pago_conta: 'id?' },
  fixos: { id: 'id', tipo: ['conta', 'renda', 'assinatura'], descricao: 'texto', valor: 'valor', categoria: 'texto?', dia: 'int?', inicio: 'mes', fim: 'mes?', ativo: 'sim', excluido: 'sistema', variavel: 'sim', pago_forma: FORMAS, pago_conta: 'id?' },
  ativos: { id: 'id', banco: 'texto', nome: 'texto', no_total: 'sim', ordem: 'int?', ativo: 'sim', excluido: 'sistema', paga: 'sim' },
  saldos: { id: 'id', mes: 'mes', ativo: 'id', valor: 'valor', aporte: 'valor?', excluido: 'sistema' },
  emprestimos: { id: 'id', pessoa: 'texto', descricao: 'texto?', data: 'data', valor: 'valor', parcelas: 'int?', excluido: 'sistema' },
  devolucoes: { id: 'id', emprestimo: 'id', data: 'data', valor: 'valor', excluido: 'sistema' },
  categorias: { id: 'id', nome: 'texto', limite: 'valor?', ordem: 'int?', excluido: 'sistema' },
  config: { id: 'id', valor: 'texto?', excluido: 'sistema' },
  fechamentos: { id: 'mes', data: 'data', excluido: 'sistema' }
};
var MAX_CORPO = 1000000;
var MAX_LINHAS = 2000;

/* ---------- entrada ---------- */

function doGet() {
  // A URL aberta no navegador não revela nada.
  return responder_({ ok: false, erro: 'login' });
}

function doPost(e) {
  try {
    var corpo = e && e.postData && e.postData.contents;
    if (!corpo || corpo.length > MAX_CORPO) return responder_({ ok: false, erro: 'pedido' });
    var pedido;
    try { pedido = JSON.parse(corpo); } catch (x) { return responder_({ ok: false, erro: 'pedido' }); }
    if (!pedido || typeof pedido !== 'object') return responder_({ ok: false, erro: 'pedido' });

    if (pedido.acao === 'entrar') return responder_(entrar_(pedido));
    if (pedido.acao === 'trocarSenha') return responder_(trocarSenha_(pedido));
    if (pedido.acao === 'sair') { sair_(pedido.token); return responder_({ ok: true }); }

    if (!autenticar_(pedido.token)) return responder_({ ok: false, erro: 'login' });

    if (pedido.acao === 'carregar') return responder_({ ok: true, dados: carregar_() });
    if (pedido.acao === 'gravar') { gravar_(pedido.ops); return responder_({ ok: true }); }
    if (pedido.acao === 'testarLembrete') return responder_(testarLembrete_());
    return responder_({ ok: false, erro: 'pedido' });
  } catch (err) {
    // Mensagens internas ficam só no registro de execuções do Apps Script.
    console.error(err && err.stack || err);
    if (err && err.validacao) return responder_({ ok: false, erro: 'dados', detalhe: err.message });
    return responder_({ ok: false, erro: 'servidor' });
  }
}

function responder_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/* ---------- acesso ----------
 * Aba "acesso", linha 2: A usuário, B senha.
 *  - Texto comum em B = senha PROVISÓRIA: só serve para criar a senha definitiva.
 *  - "pbkdf2$..." em B = senha definitiva em resumo irreversível. Ninguém a lê de volta.
 * Para resetar, digite uma nova senha provisória em B2 (mínimo de 8 caracteres).
 * Isso também encerra as sessões abertas e zera o bloqueio por tentativas.
 */

var ITERACOES = 60000;
var MIN_SENHA = 10;
var ESPERAS = [0, 0, 0, 0, 1, 5, 15, 30, 60]; // minutos, conforme os erros seguidos

function lerAcesso_() {
  var s = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('acesso');
  if (!s) throw new Error('Aba ausente: acesso');
  var v = s.getRange(2, 1, 1, 2).getValues()[0];
  var senha = String(v[1]), pronta = senha.indexOf('pbkdf2$') === 0;
  return { aba: s, usuario: String(v[0]).trim().toLowerCase(), senha: pronta ? senha.trim() : senha, provisoria: !pronta };
}

function pimenta_() {
  // Segredo que fica fora da planilha: sem ele, copiar a célula não ajuda a adivinhar a senha.
  var p = PropertiesService.getScriptProperties(), v = p.getProperty('PIMENTA');
  if (!v) { v = aleatorio_(); p.setProperty('PIMENTA', v); }
  return v;
}

function aleatorio_() { return (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, ''); }

function resumirSenha_(senha, sal, n) { return pbkdf2_(pimenta_() + ':' + senha.normalize('NFC'), sal, n); }

function criarResumo_(senha) {
  var sal = aleatorio_();
  return 'pbkdf2$' + ITERACOES + '$' + sal + '$' + resumirSenha_(senha, sal, ITERACOES);
}

function iguais_(a, b) {
  a = sha256Hex_(String(a)); b = sha256Hex_(String(b));
  var d = 0;
  for (var i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

/** Confere usuário e senha, com limite de tentativas. Devolve o acesso ou um objeto {erro}. */
function conferirSenha_(usuario, senha) {
  if (typeof usuario !== 'string' || typeof senha !== 'string' || !usuario || !senha || usuario.length > 60 || senha.length > 200) return { erro: 'login' };
  var trava = LockService.getScriptLock();
  trava.waitLock(20000); // uma tentativa por vez: não dá para disparar milhares em paralelo
  try {
    var ac = lerAcesso_(), props = PropertiesService.getScriptProperties();
    var certo = !!ac.usuario && iguais_(usuario.trim().toLowerCase(), ac.usuario);
    // Usuário inexistente tem contador próprio: não revela nada e não bloqueia o dono.
    var chave = certo ? 'ERROS_DONO' : 'ERROS_OUTROS';
    var marca = sha256Hex_(ac.senha).slice(0, 16), agora = Date.now(), e;
    try { e = JSON.parse(props.getProperty(chave)) || {}; } catch (x) { e = {}; }
    if (e.marca !== marca) e = { marca: marca, n: 0, ate: 0 };
    if (e.ate > agora) return { erro: 'espera', minutos: Math.ceil((e.ate - agora) / 60000) };

    var ok = false;
    if (ac.provisoria) {
      ok = iguais_(senha, ac.senha) && ac.senha.length >= 8;
    } else {
      var p = ac.senha.split('$');
      ok = p.length === 4 && iguais_(resumirSenha_(senha, p[2], Number(p[1])), p[3]);
    }
    if (certo && ok) {
      if (e.n) props.deleteProperty(chave);
      return ac;
    }
    e.n = (e.n || 0) + 1;
    e.ate = agora + ESPERAS[Math.min(e.n, ESPERAS.length) - 1] * 60000;
    props.setProperty(chave, JSON.stringify(e));
    return { erro: 'login' };
  } finally { trava.releaseLock(); }
}

function entrar_(pedido) {
  var ac = conferirSenha_(pedido.usuario, pedido.senha);
  if (ac.erro) return { ok: false, erro: ac.erro, minutos: ac.minutos };
  if (ac.provisoria) return { ok: false, erro: 'trocar' }; // a provisória nunca abre os dados
  return { ok: true, token: abrirSessao_(ac.senha) };
}

function trocarSenha_(pedido) {
  var ac = conferirSenha_(pedido.usuario, pedido.senha);
  if (ac.erro) return { ok: false, erro: ac.erro, minutos: ac.minutos };
  var nova = pedido.nova;
  if (typeof nova !== 'string' || nova.length < MIN_SENHA || nova.length > 200) throw invalido_('A nova senha precisa ter pelo menos ' + MIN_SENHA + ' caracteres');
  if (nova === pedido.senha) throw invalido_('A nova senha precisa ser diferente da atual');
  if (nova.toLowerCase().indexOf(ac.usuario) >= 0 || /^(.)\1+$/.test(nova)) throw invalido_('Escolha uma senha mais difícil de adivinhar');
  var resumo = criarResumo_(nova);
  ac.aba.getRange(2, 2).setNumberFormat('@').setValue(resumo);
  SpreadsheetApp.flush();
  return { ok: true, token: abrirSessao_(resumo) };
}

/* Sessão: até 1 hora sem uso, 6 horas no máximo. Trocar ou resetar a senha encerra todas. */
function abrirSessao_(senhaGravada) {
  var token = aleatorio_();
  CacheService.getScriptCache().put('s_' + sha256Hex_(token), JSON.stringify({ m: sha256Hex_(senhaGravada).slice(0, 32), ate: Date.now() + 6 * 3600000 }), 3600);
  return token;
}

function autenticar_(token) {
  if (typeof token !== 'string' || !/^[0-9a-f]{64}$/.test(token)) return false;
  var cache = CacheService.getScriptCache(), chave = 's_' + sha256Hex_(token), v = cache.get(chave);
  if (!v) return false;
  var s = JSON.parse(v), ac = lerAcesso_();
  if (ac.provisoria || s.ate < Date.now() || s.m !== sha256Hex_(ac.senha).slice(0, 32)) { cache.remove(chave); return false; }
  cache.put(chave, v, 3600);
  return true;
}

function sair_(token) {
  if (typeof token === 'string' && token.length === 64) CacheService.getScriptCache().remove('s_' + sha256Hex_(token));
}

/* ---------- SHA-256 e PBKDF2 (RFC 8018), em JavaScript puro por velocidade ---------- */

var K_ = (function () {
  var k = [], n = 2;
  while (k.length < 64) {
    var primo = true;
    for (var d = 2; d * d <= n; d++) if (n % d === 0) { primo = false; break; }
    if (primo) { var r = Math.pow(n, 1 / 3); k.push(((r - Math.floor(r)) * 4294967296) | 0); }
    n++;
  }
  return new Int32Array(k);
})();
var H0_ = new Int32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
var W_ = new Int32Array(64);

function bloco_(h, m, p) {
  var w = W_, i, x, y, t1, t2;
  for (i = 0; i < 16; i++) w[i] = m[p + i];
  for (; i < 64; i++) {
    x = w[i - 15]; y = w[i - 2];
    w[i] = (w[i - 16] + ((x >>> 7 | x << 25) ^ (x >>> 18 | x << 14) ^ (x >>> 3)) + w[i - 7] + ((y >>> 17 | y << 15) ^ (y >>> 19 | y << 13) ^ (y >>> 10))) | 0;
  }
  var a = h[0], b = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], q = h[7];
  for (i = 0; i < 64; i++) {
    t1 = (q + ((e >>> 6 | e << 26) ^ (e >>> 11 | e << 21) ^ (e >>> 25 | e << 7)) + ((e & f) ^ (~e & g)) + K_[i] + w[i]) | 0;
    t2 = (((a >>> 2 | a << 30) ^ (a >>> 13 | a << 19) ^ (a >>> 22 | a << 10)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
    q = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
  }
  h[0] += a; h[1] += b; h[2] += c; h[3] += d; h[4] += e; h[5] += f; h[6] += g; h[7] += q;
}

function bytes_(t) {
  var u = unescape(encodeURIComponent(t)), b = new Uint8Array(u.length);
  for (var i = 0; i < u.length; i++) b[i] = u.charCodeAt(i);
  return b;
}

/** Continua um SHA-256 a partir do estado h, com "antes" bytes já processados. */
function fechar_(h, b, antes) {
  var n = b.length, m = new Int32Array((((n + 8) >> 6) + 1) * 16);
  for (var i = 0; i < n; i++) m[i >> 2] |= b[i] << (24 - (i & 3) * 8);
  m[n >> 2] |= 0x80 << (24 - (n & 3) * 8);
  m[m.length - 1] = (n + antes) * 8;
  for (var p = 0; p < m.length; p += 16) bloco_(h, m, p);
  return h;
}

function hex_(h) {
  var s = '';
  for (var i = 0; i < h.length; i++) s += ('0000000' + (h[i] >>> 0).toString(16)).slice(-8);
  return s;
}

function sha256Hex_(t) { return hex_(fechar_(new Int32Array(H0_), bytes_(t), 0)); }

function pbkdf2_(senha, sal, voltas) {
  var k = bytes_(senha), i, j;
  if (k.length > 64) {
    var hk = fechar_(new Int32Array(H0_), k, 0); k = new Uint8Array(32);
    for (i = 0; i < 32; i++) k[i] = hk[i >> 2] >>> (24 - (i & 3) * 8);
  }
  var pi = new Int32Array(16), po = new Int32Array(16);
  for (i = 0; i < 64; i++) { var c = i < k.length ? k[i] : 0; pi[i >> 2] |= (c ^ 0x36) << (24 - (i & 3) * 8); po[i >> 2] |= (c ^ 0x5c) << (24 - (i & 3) * 8); }
  var hi = new Int32Array(H0_), ho = new Int32Array(H0_);
  bloco_(hi, pi, 0); bloco_(ho, po, 0);
  var s = bytes_(sal), comIndice = new Uint8Array(s.length + 4);
  comIndice.set(s); comIndice[s.length + 3] = 1;
  var m = new Int32Array(16), u = new Int32Array(8);
  m[8] = 0x80000000 | 0; m[15] = 768;
  var dentro = fechar_(new Int32Array(hi), comIndice, 64);
  m.set(dentro); u.set(ho); bloco_(u, m, 0);
  var saida = new Int32Array(u);
  for (i = 1; i < voltas; i++) {
    m.set(u); u.set(hi); bloco_(u, m, 0);
    m.set(u); u.set(ho); bloco_(u, m, 0);
    for (j = 0; j < 8; j++) saida[j] ^= u[j];
  }
  return hex_(saida);
}

/* ---------- leitura ---------- */

function carregar_() {
  var dados = {}, excluidos = [];
  Object.keys(TABELAS).forEach(function (t) {
    var linhas = ler_(t).linhas;
    dados[t] = linhas.filter(function (l) {
      if (!l.id) return false;
      if (l.excluido) { if (String(l.id).indexOf('fx_') === 0) excluidos.push(l.id); return false; }
      delete l.excluido;
      return true;
    });
  });
  dados.excluidos = excluidos;
  return dados;
}

function aba_(t) {
  var s = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(t);
  if (!s) throw new Error('Aba ausente: ' + t);
  return s;
}

function ler_(t) {
  var aba = aba_(t), cols = Object.keys(TABELAS[t]);
  var n = aba.getLastRow();
  var tudo = aba.getRange(1, 1, Math.max(n, 1), cols.length).getValues();
  if (tudo[0].join() !== cols.join()) throw new Error('Cabeçalho alterado na aba ' + t);
  var fuso = Session.getScriptTimeZone();
  var linhas = tudo.slice(1).map(function (r) {
    var o = {};
    cols.forEach(function (c, i) {
      var v = r[i];
      // Se alguém digitar uma data direto na planilha, volta para o formato do app.
      if (v instanceof Date) v = Utilities.formatDate(v, fuso, String(TABELAS[t][c]).indexOf('mes') === 0 ? 'yyyy-MM' : 'yyyy-MM-dd');
      o[c] = v;
    });
    return o;
  });
  return { aba: aba, cols: cols, linhas: linhas };
}

/* ---------- gravação ---------- */

function invalido_(msg) { var e = new Error(msg); e.validacao = true; return e; }

function limpar_(t, linha) {
  var esquema = TABELAS[t], saida = {};
  if (!linha || typeof linha !== 'object') throw invalido_('Linha inválida');
  Object.keys(linha).forEach(function (k) {
    if (!Object.prototype.hasOwnProperty.call(esquema, k) || esquema[k] === 'sistema') throw invalido_('Campo desconhecido em ' + t);
  });
  Object.keys(esquema).forEach(function (c) {
    var tipo = esquema[c], v = linha[c];
    if (tipo === 'sistema') { saida[c] = ''; return; }
    if (v === undefined || v === null) v = '';
    if (Array.isArray(tipo)) {
      if (tipo.indexOf(v) < 0) throw invalido_('Valor inválido em ' + c);
      saida[c] = v; return;
    }
    if (tipo === 'sim') { saida[c] = v === 'sim' ? 'sim' : ''; return; }
    var opcional = tipo.slice(-1) === '?', base = tipo.replace('?', '');
    if (v === '') {
      if (!opcional) throw invalido_('Faltou preencher ' + c);
      saida[c] = ''; return;
    }
    if (base === 'valor') {
      if (typeof v !== 'number' || !isFinite(v) || Math.abs(v) > 1e9) throw invalido_('Valor inválido em ' + c);
      saida[c] = Math.round(v * 100) / 100; return;
    }
    if (base === 'int') {
      if (typeof v !== 'number' || v % 1 !== 0 || v < 0 || v > 9999) throw invalido_('Número inválido em ' + c);
      saida[c] = v; return;
    }
    v = String(v);
    if (base === 'id' && !/^[\w-]{1,64}$/.test(v)) throw invalido_('Identificador inválido');
    if (base === 'mes' && !/^20\d\d-(0[1-9]|1[0-2])$/.test(v)) throw invalido_('Mês inválido');
    if (base === 'data' && !/^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(v)) throw invalido_('Data inválida');
    if (base === 'texto') {
      // Texto iniciado por = ou + viraria fórmula na planilha; aqui nunca vira.
      v = v.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/^[\s=+@'-]+/, '').trim().slice(0, 200);
      if (!v && !opcional) throw invalido_('Faltou preencher ' + c);
    }
    saida[c] = v;
  });
  return saida;
}

function gravar_(ops) {
  if (!Array.isArray(ops) || !ops.length || ops.length > 20) throw invalido_('Pedido inválido');
  // Valida tudo antes de tocar na planilha.
  var total = 0;
  var prontas = ops.map(function (op) {
    if (!op || !Object.prototype.hasOwnProperty.call(TABELAS, op.tabela)) throw invalido_('Tabela inválida');
    var linhas = (op.linhas || []).map(function (l) { return limpar_(op.tabela, l); });
    var excluir = (op.excluir || []).map(function (id) {
      if (!/^[\w-]{1,64}$/.test(String(id))) throw invalido_('Identificador inválido');
      return String(id);
    });
    total += linhas.length + excluir.length;
    return { tabela: op.tabela, linhas: linhas, excluir: excluir, seNovo: op.seNovo === true };
  });
  if (total > MAX_LINHAS) throw invalido_('Linhas demais em um só pedido');

  var trava = LockService.getScriptLock();
  trava.waitLock(20000);
  try {
    prontas.forEach(aplicar_);
    SpreadsheetApp.flush();
  } finally { trava.releaseLock(); }
}

function aplicar_(op) {
  var t = ler_(op.tabela), pos = {}, mudou = {}, base = t.linhas.length;
  t.linhas.forEach(function (l, i) { if (l.id) pos['#' + l.id] = i; });
  op.linhas.forEach(function (l) {
    var i = pos['#' + l.id];
    if (i === undefined) { i = t.linhas.length; t.linhas.push(l); pos['#' + l.id] = i; }
    else if (op.seNovo) return;
    else t.linhas[i] = l;
    mudou[i] = true;
  });
  // Exclusão só marca a linha: dá para recuperar na planilha apagando a marca.
  var agora = new Date().toISOString();
  op.excluir.forEach(function (id) {
    var i = pos['#' + id];
    if (i !== undefined) { t.linhas[i].excluido = agora; mudou[i] = true; }
  });

  var indices = Object.keys(mudou).map(Number).sort(function (a, b) { return a - b; });
  if (!indices.length) return;
  if (t.linhas.length > base) {
    var faltam = t.linhas.length + 1 - t.aba.getMaxRows();
    if (faltam > 0) t.aba.insertRowsAfter(t.aba.getMaxRows(), faltam + 200);
  }
  // Agrupa linhas vizinhas para gravar em poucos blocos.
  var ini = indices[0], fim = ini;
  for (var k = 1; k <= indices.length; k++) {
    if (k < indices.length && indices[k] - fim <= 25) { fim = indices[k]; continue; }
    escrever_(t, op.tabela, ini, fim);
    ini = fim = indices[k];
  }
}

function escrever_(t, nome, ini, fim) {
  var fmt = t.cols.map(function (c) {
    var tipo = String(TABELAS[nome][c]);
    return tipo.indexOf('valor') === 0 ? '0.00' : (tipo.indexOf('int') === 0 ? '0' : '@');
  });
  var valores = [], formatos = [];
  for (var i = ini; i <= fim; i++) {
    valores.push(t.cols.map(function (c) { var v = t.linhas[i][c]; return v === undefined || v === null ? '' : v; }));
    formatos.push(fmt);
  }
  var faixa = t.aba.getRange(ini + 2, 1, valores.length, t.cols.length);
  faixa.setNumberFormats(formatos);
  faixa.setValues(valores);
}

/* ---------- lembretes por e-mail ---------- */

var ENDERECO_APP = 'https://mab1987.github.io/budget/';

/** Roda uma vez por dia. Só envia o que estiver ligado em Ajustes > Lembretes. */
function lembretesDiarios() {
  var dados = {};
  ['config', 'fechamentos', 'saldos', 'mensal', 'fixos'].forEach(function (t) { dados[t] = ler_(t).linhas; });
  var hoje = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
  var lista = quaisLembretes_(dados, hoje);
  if (lista.length) enviarEmail_(lista.length === 1 ? lista[0] : lista.length + ' lembretes de hoje', lista);
}

function enviarEmail_(assunto, linhas) {
  // Sem valores no e-mail: ele pode aparecer na tela bloqueada do celular.
  MailApp.sendEmail(Session.getEffectiveUser().getEmail(), 'Finanças: ' + assunto, linhas.join('\n') + '\n\nAbrir o aplicativo: ' + ENDERECO_APP + '\n\nPara desligar, vá em Ajustes > Lembretes.', { name: 'Finanças' });
}

function testarLembrete_() {
  var cache = CacheService.getScriptCache();
  if (cache.get('teste_email')) throw invalido_('Espere um minuto para enviar outro teste');
  cache.put('teste_email', '1', 60);
  enviarEmail_('teste de lembrete', ['Os lembretes por e-mail estão funcionando.']);
  return { ok: true };
}

function somarDias_(iso, n) { return new Date(Date.parse(iso + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10); }
function somarMes_(mes, n) { var t = Number(mes.slice(0, 4)) * 12 + Number(mes.slice(5)) - 1 + n; return Math.floor(t / 12) + '-' + ('0' + (t % 12 + 1)).slice(-2); }
function diaNoMes_(mes, dia) { var ult = new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5)), 0)).getUTCDate(); return mes + '-' + ('0' + Math.min(dia, ult)).slice(-2); }
function diasEntre_(a, b) { return Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 86400000); }
function dataBr_(iso) { return iso.slice(8) + '/' + iso.slice(5, 7); }

function quaisLembretes_(d, hoje) {
  var vivo = function (l) { return l.id && !l.excluido; }, cfg = {}, datas = {}, out = [], mes = hoje.slice(0, 7);
  d.config.filter(vivo).forEach(function (c) { cfg[c.id] = String(c.valor); });
  d.fechamentos.filter(vivo).forEach(function (f) { datas[f.id] = f.data; });

  if (cfg.lembrete_fechamento === 'sim') {
    var F = Number(cfg.fechamento) || 3, V = Number(cfg.vencimento) || 10;
    var fecha = function (f) { return datas[f] || diaNoMes_(F < V ? f : somarMes_(f, -1), F); };
    var aberta = somarMes_(mes, -1);
    while (fecha(aberta) < hoje) aberta = somarMes_(aberta, 1);
    var passou = diasEntre_(fecha(somarMes_(aberta, -1)), hoje);
    // No décimo dia e, se ninguém confirmar, a cada três dias.
    if (!datas[aberta] && passou >= 10 && (passou - 10) % 3 === 0) out.push('Confirme o melhor dia para compra desta fatura. Previsão: ' + dataBr_(somarDias_(fecha(aberta), 1)) + '.');
  }
  if (cfg.lembrete_saldos === 'sim') {
    var dia = Number(hoje.slice(8));
    if ([1, 3, 6].indexOf(dia) >= 0 && !d.saldos.some(function (s) { return vivo(s) && s.mes === mes; })) out.push('Atualize os saldos das suas contas: o mês passado já fechou.');
  }
  if (cfg.lembrete_contas === 'sim') {
    var avisar = function (nome, venc) {
      var n = diasEntre_(hoje, venc);
      if (n === 3 || n === 0) out.push(nome + (n ? ' vence em ' + dataBr_(venc) + '.' : ' vence hoje.'));
      if (n === -1) out.push(nome + ' venceu ontem e não foi marcada como paga.');
    };
    var existe = {};
    d.mensal.forEach(function (m) { existe[m.id] = true; if (vivo(m) && m.tipo === 'conta' && !m.pago && m.vencimento) avisar(m.descricao, m.vencimento); });
    // Contas do mês que ainda não viraram linha porque o aplicativo não foi aberto.
    [mes, somarMes_(mes, 1)].forEach(function (x) {
      d.fixos.filter(vivo).forEach(function (f) {
        if (f.tipo === 'conta' && f.ativo === 'sim' && f.dia && f.inicio <= x && (!f.fim || f.fim >= x) && !existe['fx_' + f.id + '_' + x]) avisar(f.descricao, diaNoMes_(x, Number(f.dia)));
      });
    });
  }
  return out;
}

/* ---------- instalação e conferência ---------- */

/** Rode esta função depois de cada atualização do código: cria colunas novas e o disparo diário. */
function instalar() {
  var pasta = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(TABELAS).forEach(function (t) {
    var cols = Object.keys(TABELAS[t]), aba = pasta.getSheetByName(t) || pasta.insertSheet(t, pasta.getSheets().length);
    if (aba.getMaxColumns() < cols.length) aba.insertColumnsAfter(aba.getMaxColumns(), cols.length - aba.getMaxColumns());
    var topo = aba.getRange(1, 1, 1, cols.length), atual = topo.getValues()[0];
    cols.forEach(function (c, i) { if (atual[i] !== '' && atual[i] !== c) throw new Error('Cabeçalho inesperado na aba ' + t + ': ' + atual[i]); });
    topo.setValues([cols]).setFontWeight('bold').setFontColor('#ffffff').setBackground('#1c2b4a');
    aba.setFrozenRows(1);
    cols.forEach(function (c, i) {
      var tipo = String(TABELAS[t][c]);
      if (atual[i] === '') aba.getRange(2, i + 1, aba.getMaxRows() - 1, 1).setNumberFormat(tipo.indexOf('valor') === 0 ? '0.00' : (tipo.indexOf('int') === 0 ? '0' : '@'));
    });
  });
  ScriptApp.getProjectTriggers().forEach(function (g) { if (g.getHandlerFunction() === 'lembretesDiarios') ScriptApp.deleteTrigger(g); });
  ScriptApp.newTrigger('lembretesDiarios').timeBased().everyDays(1).atHour(8).create();
  SpreadsheetApp.flush();
  verificarInstalacao();
}


/** Rode esta função no editor depois de instalar. Ela só confere; não mostra a senha nem altera seus dados. */
function verificarInstalacao() {
  var falhas = [], t0 = Date.now();
  Object.keys(TABELAS).forEach(function (t) {
    try { console.log(t + ': ' + ler_(t).linhas.length + ' linhas'); } catch (x) { falhas.push(x.message); }
  });
  try {
    var ac = lerAcesso_();
    if (!ac.usuario) falhas.push('Usuário vazio na aba acesso');
    if (ac.provisoria && ac.senha.length < 8) falhas.push('Senha provisória com menos de 8 caracteres');
    console.log('Senha: ' + (ac.provisoria ? 'provisória' : 'definitiva'));
  } catch (x) { falhas.push(x.message); }
  if (pbkdf2_('password', 'salt', 1) !== '120fb6cffcf8b32c43e7225256c4f837a86548c92ccc35480805987cb70be17b') falhas.push('Falha no cálculo da senha');
  t0 = Date.now(); resumirSenha_('teste', 'sal', ITERACOES); console.log('Cálculo da senha: ' + (Date.now() - t0) + ' ms');
  if (!ScriptApp.getProjectTriggers().some(function (g) { return g.getHandlerFunction() === 'lembretesDiarios'; })) falhas.push('Disparo diário ausente: rode instalar');
  console.log(falhas.length ? 'CORRIJA: ' + falhas.join(' | ') : 'Tudo certo.');
}
