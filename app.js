/* =========================================================
   EduSense — núcleo compartilhado (app.js)
   Storage, autenticação por e-mail, helpers, alertas e shell.
   Fase 2: trocar o objeto Store/Auth por chamadas ao Supabase.
   ========================================================= */
(function (w) {
'use strict';

/* ---------- configuração central ---------- */
const CFG = {
  produto: 'EduSense',
  emailContato: 'contato@edusense.app',   // TROQUE pelo e-mail real do projeto
  formEndpoint: '',                       // opcional: URL do Formspree/Supabase para receber os pedidos de demonstração
  codigoEscola: 'EDU-2026',               // código que o coordenador digita para criar conta
  series: ['6', '7', '8', '9'],
  letras: ['A', 'B', 'C', 'D'],
  serieEM: ['1', '2', '3'],               // Ensino Médio (opcional, ativado em Configurações)
  letrasEM: ['A', 'B', 'C'],
  localSala: 'Sala de aula',              // este local pede a sala/turma no check-in e no relato
  locais: ['Sala de aula', 'Pátio / Área de convivência', 'Cantina / Refeitório', 'Quadra / Ginásio', 'Corredores / Escadas', 'Banheiros', 'Biblioteca / Laboratório', 'Entrada / Saída da escola', 'Online / Redes sociais'],
  tiposRelato: ['Bullying', 'Agressão verbal', 'Agressão física', 'Cyberbullying', 'Exclusão social', 'Outro'],
  tiposCheckin: ['Apelidos ofensivos', 'Exclusão social', 'Humilhação pública', 'Agressão física', 'Ameaças', 'Cyberbullying'],
  humores: [
    { e: '😄', p: 100, l: 'Muito bem' }, { e: '🙂', p: 80, l: 'Bem' }, { e: '😐', p: 60, l: 'Normal' },
    { e: '😔', p: 40, l: 'Mal' }, { e: '😢', p: 20, l: 'Muito mal' }
  ],
  planos: {
    pequeno: { nome: 'Pequeno porte', limite: 250 },
    medio: { nome: 'Médio porte', limite: 600 },
    grande: { nome: 'Grande porte / Redes', limite: 1200 }
  }
};
const HUM_RUINS = ['😔', '😢'];

/* ---------- storage ---------- */
const Store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  str(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  setStr(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
  del(k) { try { localStorage.removeItem(k); } catch (e) {} },
  keys() { try { return Object.keys(localStorage); } catch (e) { return []; } }
};

/* ---------- utilidades ---------- */
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const validEmail = e => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(e || '').trim());
const agora = () => new Date().toLocaleString('pt-BR');
const initials = n => String(n || '?').trim().split(/\s+/).slice(0, 2).map(p => p[0]).join('').toUpperCase();
const lower = s => String(s || '').trim().toLowerCase();

function parseData(s) {
  if (!s) return null;
  const m = String(s).match(/(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[,\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (!m) return null;
  return new Date(+m[3], +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
}
const ts = s => { const d = parseData(s); return d ? d.getTime() : 0; };
const diasAtras = s => { const t = ts(s); return t ? (Date.now() - t) / 864e5 : null; };
const pontosHumor = h => { const x = CFG.humores.find(m => m.e === h); return x ? x.p : 60; };

function baixar(nome, conteudo, tipo) {
  const blob = new Blob([conteudo], { type: tipo || 'text/plain;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = nome;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function csv(linhas) {
  return '\ufeff' + linhas.map(l => l.map(c => '"' + String(c == null ? '' : c).replace(/"/g, '""') + '"').join(';')).join('\n');
}
const mailto = (to, assunto, corpo) => 'mailto:' + encodeURIComponent(to || '').replace('%40', '@') + '?subject=' + encodeURIComponent(assunto || '') + '&body=' + encodeURIComponent(corpo || '');

/* ---------- ícones ---------- */
const ICONS = {
  dashboard: '<rect x="3" y="3" width="7" height="9"/><rect x="14" y="3" width="7" height="5"/><rect x="14" y="12" width="7" height="9"/><rect x="3" y="16" width="7" height="5"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
  msg: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  radar: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 12l6-6"/>',
  users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.9"/><path d="M16 3.1a4 4 0 0 1 0 7.8"/>',
  chart: '<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>',
  settings: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',
  check: '<path d="M20 6L9 17l-5-5"/>',
  shield: '<path d="M12 2L4 5v6c0 5 3.4 9.7 8 11 4.6-1.3 8-6 8-11V5z"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'
};
const icon = (n, s) => `<svg class="ico" width="${s || 18}" height="${s || 18}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;
/* logo oficial (logoedu.png) em "chip" claro: mantém contraste nos modos escuro e claro; fallback em texto */
const logoHTML = (h) => `<span class="logo-chip" style="--logo-h:${h || 34}px"><img class="logo-img" src="logoedu.png" alt="EduSense" onerror="this.parentNode.classList.add('logo-fallback');this.parentNode.textContent='EduSense'"></span>`;

/* ---------- tema ---------- */
const tr = (k, d) => (w.I18n ? w.I18n.t(k, d) : d);
function temaAtual() { return Store.str('temaEduSense') === 'light' ? 'light' : 'dark'; }
function aplicarTema() { document.documentElement.setAttribute('data-theme', temaAtual()); }
function alternarTema() {
  Store.setStr('temaEduSense', temaAtual() === 'light' ? 'dark' : 'light');
  aplicarTema(); atualizarBotoesTema();
}
function atualizarBotoesTema() {
  document.querySelectorAll('[data-theme-toggle]').forEach(b => {
    const claro = temaAtual() === 'light';
    const txt = claro ? tr('theme.dark', 'Modo escuro') : tr('theme.light', 'Modo claro');
    b.innerHTML = icon(claro ? 'moon' : 'sun') + '<span class="lbl">' + txt + '</span>';
    b.setAttribute('aria-label', txt);
  });
}
aplicarTema();

/* ---------- turmas ---------- */
const configEscola = () => Store.get('escolaConfig', {}) || {};
const ensinoMedioAtivo = () => !!configEscola().ensinoMedio || Store.keys().some(k => /^turmaAlunos_[1-3]EM[A-C]$/.test(k) && (Store.get(k, []) || []).length > 0);
function turmaKeys() {
  const r = []; CFG.series.forEach(s => CFG.letras.forEach(l => r.push(s + l)));
  if (ensinoMedioAtivo()) CFG.serieEM.forEach(s => CFG.letrasEM.forEach(l => r.push(s + 'EM' + l)));
  return r;
}
function gruposTurmas() {
  const g = CFG.series.map(s => ({ rotulo: s + 'º ano', keys: CFG.letras.map(l => s + l) }));
  if (ensinoMedioAtivo()) CFG.serieEM.forEach(s => g.push({ rotulo: s + 'º EM', keys: CFG.letrasEM.map(l => s + 'EM' + l) }));
  return g;
}
const nomeTurma = k => !k ? '' : /^[1-3]EM[A-C]$/.test(k) ? k.charAt(0) + 'º EM ' + k.charAt(3) : k.charAt(0) + 'º' + k.slice(1);

/* locais da escola: padrão universal, editável em Configurações */
function getLocais(incluirUsados) {
  const custom = configEscola().locaisCustom;
  let lista = (Array.isArray(custom) && custom.length) ? custom.slice() : CFG.locais.slice();
  if (incluirUsados) {
    const usados = [];
    getRelatos().forEach(r => { if (r.local) usados.push(r.local); });
    getCheckins().forEach(c => { if (c.local) usados.push(c.local); });
    usados.forEach(l => { if (!lista.includes(l)) lista.push(l); });
  }
  return lista;
}
const getTurma = k => { const v = Store.get('turmaAlunos_' + k, []); return Array.isArray(v) ? v : []; };
const setTurma = (k, a) => Store.set('turmaAlunos_' + k, a);
function todosAlunos() { const r = []; turmaKeys().forEach(k => getTurma(k).forEach(a => r.push(Object.assign({}, a, { turma: k })))); return r; }
function resumo() {
  const r = { bem: 0, obs: 0, risco: 0, total: 0 };
  todosAlunos().forEach(a => { if (r[a.status] !== undefined) { r[a.status]++; r.total++; } });
  return r;
}
function adicionarAlunoTurma(turma, aluno) {
  const arr = getTurma(turma);
  const ja = arr.find(a => (aluno.email && a.email && lower(a.email) === lower(aluno.email)) || lower(a.nome) === lower(aluno.nome));
  if (ja) { if (aluno.email && !ja.email) { ja.email = aluno.email; setTurma(turma, arr); } return false; }
  arr.push({ nome: aluno.nome, status: aluno.status || 'bem', email: aluno.email || '' });
  setTurma(turma, arr); return true;
}
function fichaLink(nome, email) {
  const a = todosAlunos().find(x => (email && x.email && lower(x.email) === lower(email)) || lower(x.nome) === lower(nome));
  return a ? 'aluno.html?nome=' + encodeURIComponent(a.nome) + '&turma=' + a.turma : '';
}

/* ---------- dados: relatos, check-ins, avaliações ---------- */
function getRelatos() {
  const arr = Store.get('relatos', []);
  if (!Array.isArray(arr)) return [];
  let m = false;
  arr.forEach((r, i) => {
    if (!r.id) { r.id = uid() + i; m = true; }
    if (!r.status) { r.status = 'Novo'; m = true; }
    if (!r.descricao && r.texto) { r.descricao = r.texto; m = true; }
    if (!r.texto && r.descricao) { r.texto = r.descricao; m = true; }
  });
  if (m) Store.set('relatos', arr);
  return arr;
}
const saveRelatos = a => Store.set('relatos', a);
const getCheckins = () => { const v = Store.get('checkins', []); return Array.isArray(v) ? v : []; };
function getAvaliacoes() {
  const arr = Store.get('avaliacoes', []).slice();
  const ult = Store.get('ultimaAvaliacao', null);
  if (ult && ult.aluno && !arr.some(a => a.aluno === ult.aluno && a.obs === ult.obs && a.participacao === ult.participacao)) arr.push(ult);
  return arr;
}
const ehDoUsuario = (item, u) => !!u && ((item.email && u.email && lower(item.email) === lower(u.email)) || lower(item.nome) === lower(u.nome));

/* ---------- alertas (compartilhado: dashboard, alertas, sidebar) ---------- */
function ocorrenciasPorLocal() {
  const c = {};
  getRelatos().forEach(r => { if (r.local) c[r.local] = (c[r.local] || 0) + 1; });
  getCheckins().forEach(k => { if (k.bullying === 'Sim' && k.local) c[k.local] = (c[k.local] || 0) + 1; });
  return c;
}
function gerarAlertas() {
  const out = [];
  todosAlunos().forEach(a => {
    if (a.status === 'risco') out.push({ id: 'risco:' + a.turma + ':' + a.nome, nivel: 'alto', tipo: 'Aluno em risco', titulo: a.nome + ' está marcado como risco', desc: 'Turma ' + nomeTurma(a.turma) + ' · abra a ficha para ver o histórico.', quando: '', ts: 0, link: 'aluno.html?nome=' + encodeURIComponent(a.nome) + '&turma=' + a.turma });
  });
  const checkins = getCheckins();
  checkins.forEach(c => {
    if (c.bullying === 'Sim' || HUM_RUINS.includes(c.humor) || c.seguro === 'Não') {
      const partes = [c.bullying === 'Sim' ? 'Relatou bullying' + (c.tipo ? ' (' + c.tipo + ')' : '') : '', c.local ? 'Local: ' + c.local : '', c.seguro === 'Não' ? 'Não se sentiu seguro' : '', c.conversar === 'Sim' ? 'Quer conversar com alguém' : ''].filter(Boolean);
      out.push({ id: 'checkin:' + c.nome + ':' + c.dataHora, nivel: c.bullying === 'Sim' ? 'alto' : 'medio', tipo: 'Check-in', titulo: c.nome + ' registrou um check-in de atenção', desc: partes.join(' · ') || 'Humor ' + c.humor, quando: c.dataHora, ts: ts(c.dataHora), link: fichaLink(c.nome, c.email) });
    }
  });
  getRelatos().filter(r => r.status === 'Novo').forEach(r => {
    out.push({ id: 'relato:' + r.id, nivel: (r.conversar || r.tipo === 'Agressão física') ? 'alto' : 'medio', tipo: 'Relato', titulo: 'Novo relato: ' + r.tipo, desc: (r.anonimo ? 'Anônimo' : r.nome) + ' · ' + (r.local || 'local não informado') + (r.conversar ? ' · pediu conversa' : ''), quando: r.dataHora, ts: ts(r.dataHora), link: 'relatos.html' });
  });
  const locais = ocorrenciasPorLocal();
  Object.keys(locais).forEach(l => {
    if (locais[l] >= 3) out.push({ id: 'local:' + l + ':' + locais[l], nivel: 'alto', tipo: 'Local crítico', titulo: l + ' concentra ' + locais[l] + ' ocorrências', desc: 'Considere reforçar a supervisão neste local.', quando: '', ts: 0, link: 'relatorios.html' });
  });
  const porAluno = {};
  checkins.forEach(c => { const k = lower(c.email || c.nome); (porAluno[k] = porAluno[k] || []).push(c); });
  Object.keys(porAluno).forEach(k => {
    const l = porAluno[k].slice().sort((a, b) => ts(a.dataHora) - ts(b.dataHora));
    let seq = 0;
    for (let i = l.length - 1; i >= 0 && HUM_RUINS.includes(l[i].humor); i--) seq++;
    if (seq >= 3) out.push({ id: 'seq:' + k + ':' + seq, nivel: 'alto', tipo: 'Isolamento', titulo: l[0].nome + ' teve ' + seq + ' check-ins negativos seguidos', desc: 'Possível sofrimento emocional ou isolamento.', quando: l[l.length - 1].dataHora, ts: ts(l[l.length - 1].dataHora), link: fichaLink(l[0].nome, l[0].email) });
  });
  getAvaliacoes().filter(a => a.mudanca === 'Sim').forEach(a => {
    out.push({ id: 'aval:' + (a.id || a.aluno + a.obs), nivel: 'medio', tipo: 'Professor', titulo: 'Professor sinalizou mudança de comportamento: ' + a.aluno, desc: 'Participação ' + a.participacao + ' · interação ' + a.interacao, quando: a.dataHora || '', ts: ts(a.dataHora), link: a.turma ? 'aluno.html?nome=' + encodeURIComponent(a.aluno) + '&turma=' + a.turma : '' });
  });
  const rank = { alto: 0, medio: 1, info: 2 };
  return out.sort((a, b) => rank[a.nivel] - rank[b.nivel] || b.ts - a.ts);
}
const alertasVistos = () => Store.get('alertasVistos', []);

/* ---------- autenticação (client-side; trocar por Supabase Auth na Fase 2) ---------- */
async function hashSenha(s) {
  const txt = 'edusense:' + s;
  try {
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt));
    return Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, '0')).join('');
  } catch (e) {
    let h = 5381; for (let i = 0; i < txt.length; i++) h = ((h << 5) + h + txt.charCodeAt(i)) | 0;
    return 'x' + h;
  }
}
const Auth = {
  current() {
    const nome = Store.str('usuarioLogado'), tipo = Store.str('tipoUsuario');
    if (!nome || !tipo) return null;
    return { nome, tipo, email: Store.str('usuarioEmail') || '', turma: Store.str('turmaAluno') || '' };
  },
  start(u) {
    Store.setStr('usuarioLogado', u.nome); Store.setStr('tipoUsuario', u.tipo); Store.setStr('usuarioEmail', u.email || '');
    if (u.tipo === 'aluno' && u.turma) Store.setStr('turmaAluno', u.turma); else Store.del('turmaAluno');
  },
  logout() { ['usuarioLogado', 'tipoUsuario', 'usuarioEmail', 'turmaAluno'].forEach(Store.del); location.href = 'login.html'; },
  home(tipo) { return tipo === 'coordenador' ? 'escola-dashboard.html' : 'aluno-checkin.html'; },
  async register(d) {
    const nome = (d.nome || '').trim(), email = lower(d.email);
    if (nome.length < 3) return { ok: false, cod: 'nome', erro: 'Informe seu nome completo.' };
    if (!validEmail(email)) return { ok: false, cod: 'email', erro: 'Informe um e-mail válido.' };
    if (d.tipo === 'aluno' && !d.turma) return { ok: false, cod: 'turma', erro: 'Selecione sua turma.' };
    if (d.tipo === 'coordenador' && String(d.codigo || '').trim().toUpperCase() !== CFG.codigoEscola) return { ok: false, cod: 'codigo', erro: 'Código da escola inválido. Peça o código à direção.' };
    if ((d.senha || '').length < 6) return { ok: false, cod: 'senhaCurta', erro: 'A senha precisa ter pelo menos 6 caracteres.' };
    if (d.senha !== d.confirmar) return { ok: false, cod: 'senhaDif', erro: 'As senhas não conferem.' };
    if (!d.aceite) return { ok: false, cod: 'aceite', erro: 'Aceite a Política de Privacidade para continuar.' };
    const users = Store.get('usuarios', []);
    if (users.some(u => u.email === email)) return { ok: false, cod: 'existe', erro: 'Já existe uma conta com este e-mail. Use "Entrar".' };
    const user = { id: uid(), nome, email, tipo: d.tipo, turma: d.tipo === 'aluno' ? d.turma : '', senhaHash: await hashSenha(d.senha), criadoEm: agora() };
    users.push(user); Store.set('usuarios', users);
    if (user.tipo === 'aluno') adicionarAlunoTurma(user.turma, { nome, email, status: 'bem' });
    Auth.start(user);
    return { ok: true, user };
  },
  async login(d) {
    const email = lower(d.email);
    if (!validEmail(email) || !d.senha) return { ok: false, cod: 'vazio', erro: 'Informe e-mail e senha.' };
    const user = Store.get('usuarios', []).find(u => u.email === email && u.tipo === d.tipo);
    if (!user || user.senhaHash !== await hashSenha(d.senha)) return { ok: false, cod: 'cred', erro: 'E-mail ou senha incorretos (confira também se escolheu o perfil certo).' };
    if (user.tipo === 'aluno' && user.turma) adicionarAlunoTurma(user.turma, { nome: user.nome, email: user.email, status: 'bem' });
    Auth.start(user);
    return { ok: true, user };
  },
  demo(tipo) {
    const users = Store.get('usuarios', []);
    const email = tipo === 'coordenador' ? 'coordenacao@demo.edusense.app' : 'aluno@demo.edusense.app';
    let u = users.find(x => x.email === email);
    if (!u) {
      u = { id: uid(), nome: tipo === 'coordenador' ? 'Coordenação Demo' : 'Aluno Demo', email, tipo, turma: tipo === 'aluno' ? '6A' : '', senhaHash: 'demo', criadoEm: agora(), demo: true };
      users.push(u); Store.set('usuarios', users);
    }
    if (u.tipo === 'aluno') adicionarAlunoTurma(u.turma, { nome: u.nome, email: u.email, status: 'bem' });
    Auth.start(u); return u;
  }
};

/* ---------- contato comercial: pedido de demonstração / piloto ---------- */
async function enviarSolicitacao(d) {
  const lista = Store.get('solicitacoesDemo', []);
  const item = { id: uid(), nome: d.nome, escola: d.escola, cargo: d.cargo, contato: d.contato, idioma: d.idioma || 'pt', dataHora: agora() };
  lista.push(item); Store.set('solicitacoesDemo', lista);
  if (CFG.formEndpoint) {
    try {
      const r = await fetch(CFG.formEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' }, body: JSON.stringify(item) });
      return { ok: true, enviado: r.ok };
    } catch (e) { return { ok: true, enviado: false }; }
  }
  return { ok: true, enviado: false };
}

/* ---------- UI: toast e confirmação ---------- */
function toast(msg, tipo) {
  let c = document.getElementById('toasts');
  if (!c) { c = document.createElement('div'); c.id = 'toasts'; c.setAttribute('aria-live', 'polite'); document.body.appendChild(c); }
  const t = document.createElement('div'); t.className = 'toast ' + (tipo || 'ok'); t.textContent = msg;
  c.appendChild(t);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300); }, 3400);
}
function confirmar(msg, op) {
  op = op || {};
  return new Promise(res => {
    const o = document.createElement('div'); o.className = 'modal-bg';
    o.innerHTML = `<div class="modal" role="dialog" aria-modal="true"><h3>${esc(op.titulo || 'Tem certeza?')}</h3><p>${esc(msg)}</p><div class="modal-actions"><button class="btn btn-ghost" data-r="0">Cancelar</button><button class="btn ${op.perigo ? 'btn-danger' : 'btn-primary'}" data-r="1">${esc(op.ok || 'Confirmar')}</button></div></div>`;
    document.body.appendChild(o);
    const fim = v => { o.remove(); document.removeEventListener('keydown', kd); res(v); };
    const kd = e => { if (e.key === 'Escape') fim(false); };
    document.addEventListener('keydown', kd);
    o.addEventListener('click', e => { if (e.target === o) return fim(false); const b = e.target.closest('[data-r]'); if (b) fim(b.dataset.r === '1'); });
    o.querySelector('[data-r="1"]').focus();
  });
}

/* ---------- shell (sidebar / topbar) ---------- */
function buildShell() {
  const role = document.body.dataset.role, main = document.getElementById('page');
  if (!main || (role !== 'coord' && role !== 'aluno')) return;
  const u = Auth.current() || { nome: 'Visitante', email: '', tipo: '' };
  const ativo = document.body.dataset.nav || '', titulo = document.body.dataset.title || '';
  const wrap = document.createElement('div'); wrap.className = 'app app-' + role;
  const userChip = `<div class="user-chip"><span class="avatar">${esc(initials(u.nome))}</span><span class="user-info"><strong>${esc(u.nome)}</strong><small>${esc(u.email || (role === 'coord' ? 'Coordenação' : 'Aluno'))}</small></span></div>`;
  const sair = `<button class="btn btn-ghost btn-sm" id="btnSair" title="Sair">${icon('out')}<span class="lbl">Sair</span></button>`;
  const temaBtn = `<button class="btn btn-ghost btn-sm" data-theme-toggle></button>`;

  if (role === 'coord') {
    const novos = getRelatos().filter(r => r.status === 'Novo').length;
    const vistos = alertasVistos();
    const al = gerarAlertas().filter(a => a.nivel !== 'info' && !vistos.includes(a.id)).length;
    const links = [
      ['escola-dashboard.html', 'dashboard', 'Dashboard', 0], ['alertas.html', 'bell', 'Alertas', al], ['relatos.html', 'msg', 'Relatos', novos],
      ['radar.html', 'radar', 'Radar', 0], ['turmas.html', 'users', 'Turmas', 0], ['relatorios.html', 'chart', 'Relatórios', 0], ['configuracoes.html', 'settings', 'Configurações', 0]
    ];
    const cfgEscola = Store.get('escolaConfig', {});
    wrap.innerHTML = `
      <div class="scrim"></div>
      <aside class="sidebar" id="sidebar">
        <a class="brand" href="escola-dashboard.html" aria-label="EduSense">${logoHTML(34)}</a>
        <nav class="nav" aria-label="Navegação principal">${links.map(l => `<a href="${l[0]}" class="${ativo === l[0].replace('.html', '') ? 'active' : ''}">${icon(l[1])}<span>${l[2]}</span>${l[3] ? `<span class="count">${l[3] > 99 ? '99+' : l[3]}</span>` : ''}</a>`).join('')}</nav>
        <div class="sidebar-foot"><strong>${esc(cfgEscola.nome || 'Sua escola')}</strong><br>🔒 LGPD · Privacy by Design</div>
      </aside>
      <div class="content">
        <header class="topbar"><button class="btn btn-ghost btn-sm menu-btn" id="btnMenu" aria-label="Abrir menu">${icon('menu')}</button><div class="topbar-title">${esc(titulo)}</div><div class="topbar-right">${temaBtn}${userChip}${sair}</div></header>
      </div>`;
    wrap.querySelector('.content').appendChild(main);
  } else {
    const tabs = [['aluno-dashboard.html', 'home', 'Início'], ['aluno-checkin.html', 'check', 'Check-in'], ['relato.html', 'shield', 'Relato']];
    wrap.innerHTML = `
      <header class="s-top"><div class="s-top-in">
        <a class="brand" href="aluno-dashboard.html" aria-label="EduSense">${logoHTML(30)}</a>
        <nav class="s-nav" aria-label="Navegação do aluno">${tabs.map(t => `<a href="${t[0]}" class="${ativo === t[0].replace('.html', '') ? 'active' : ''}">${icon(t[1], 16)}<span>${t[2]}</span></a>`).join('')}</nav>
        <div class="topbar-right">${temaBtn}${userChip}${sair}</div>
      </div></header>`;
    wrap.appendChild(main);
  }
  document.body.insertBefore(wrap, document.body.firstChild);
  const sb = wrap.querySelector('#btnMenu');
  if (sb) { sb.onclick = () => wrap.classList.toggle('open'); wrap.querySelector('.scrim').onclick = () => wrap.classList.remove('open'); }
  document.getElementById('btnSair').onclick = Auth.logout;
}

/* ---------- guarda de acesso + boot ---------- */
function guard() {
  const role = document.body.dataset.role;
  if (role !== 'coord' && role !== 'aluno') return true;
  const u = Auth.current();
  const alvo = role === 'coord' ? 'coordenador' : 'aluno';
  if (!u) { location.replace('login.html?next=' + encodeURIComponent(location.pathname.split('/').pop() + location.search)); return false; }
  if (u.tipo !== alvo) { location.replace(Auth.home(u.tipo)); return false; }
  return true;
}
function boot() {
  if (!guard()) return;
  buildShell();
  document.querySelectorAll('[data-theme-toggle]').forEach(b => b.addEventListener('click', alternarTema));
  atualizarBotoesTema();
  document.querySelectorAll('[data-contact]').forEach(a => { a.href = 'mailto:' + CFG.emailContato; if (!a.dataset.keep) a.textContent = CFG.emailContato; });
  document.body.classList.add('ready');
}
function ready(fn) { if (document.readyState !== 'loading') fn(); else document.addEventListener('DOMContentLoaded', fn); }
ready(boot);

w.EduSense = {
  CFG, Store, esc, uid, validEmail, agora, initials, lower, parseData, ts, diasAtras, pontosHumor, baixar, csv, mailto, icon, logoHTML, getLocais, gruposTurmas, ensinoMedioAtivo, configEscola, enviarSolicitacao,
  Auth, turmaKeys, nomeTurma, getTurma, setTurma, todosAlunos, resumo, adicionarAlunoTurma, fichaLink,
  getRelatos, saveRelatos, getCheckins, getAvaliacoes, ehDoUsuario, ocorrenciasPorLocal, gerarAlertas, alertasVistos,
  toast, confirmar, ready, alternarTema, temaAtual, atualizarBotoesTema, HUM_RUINS
};
})(window);
