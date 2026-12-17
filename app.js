/* =========================================================
   MAPA DA FASE 2 (Supabase) — onde cada parte será trocada:
   • Store (t:<escolaId>:<chave>)  -> tabelas com coluna school_id + Row Level Security
       turmaAlunos_*  -> students | checkins -> checkins | relatos -> reports | avaliacoes -> assessments
       escolaConfig   -> school_settings    | alertasVistos -> alert_seen
   • Escolas / Admin               -> tabela `schools` (nome, plano, ativa, codigo_coord, codigo_aluno);
                                      criar escola = Edge Function com service role (a senha mestra sai do front-end)
   • Auth                          -> Supabase Auth (e-mail + senha) + tabela `profiles` (user_id, school_id, role, turma)
   • EduSenseAI.chamarLLM          -> Edge Function (a chave do LLM fica só no servidor)
   • enviarSolicitacao             -> tabela `leads` (ou e-mail via Edge Function)
   Procure por "SUPABASE:" neste arquivo para achar cada ponto.
   ========================================================= */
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
  // Supabase: a chave publishable/anon é pública por design; a segurança vem do RLS. NUNCA coloque a service_role/secret key aqui.
  supabaseUrl: 'https://psmkcpibiakeqmlrxfib.supabase.co',
  supabaseKey: 'sb_publishable_-_uXuaYajvV_OAu1Zxasfg_LqXqDkcA',
  emailContato: 'contatoedusense@gmail.com',
  // Pedidos de demonstração chegam neste e-mail via FormSubmit (serviço gratuito). Na primeira vez, o FormSubmit
  // envia um e-mail de ativação para o endereço acima: clique no link uma única vez.
  formEndpoint: 'https://formsubmit.co/ajax/contatoedusense@gmail.com',
  adminSenha: 'ADMIN-EDUSENSE',           // senha do painel "Ativar nova escola" (só protótipo: trocar por servidor na Fase 2)
  aiEndpoint: '',                         // Fase 2: URL da Edge Function do Supabase que chama o LLM (sem chave no front-end)
  series: ['6', '7', '8', '9'],
  letras: ['A', 'B', 'C', 'D'],
  serieEM: ['1', '2', '3'],               // Ensino Médio (opcional, ativado em Configurações)
  letrasEM: ['A', 'B', 'C'],
  localSala: 'Sala de aula',              // este local pede a sala/turma no check-in e no relato
  locais: ['Sala de aula', 'Pátio / Área de convivência', 'Cantina / Refeitório', 'Quadra / Ginásio', 'Corredores / Escadas', 'Banheiros', 'Biblioteca / Laboratório', 'Entrada / Saída da escola'],
  // Categorias específicas de ocorrência (sem rótulo genérico). Mantém os nomes que já existiam: Agressão física, Agressão verbal, Exclusão social e Outro.
  tiposRelato: ['Agressão física', 'Agressão verbal', 'Ameaças e intimidação', 'Apelidos ofensivos', 'Humilhação pública', 'Exclusão social', 'Ofensas ou perseguição online', 'Discriminação', 'Outro'],
  tiposCheckin: ['Apelidos ofensivos', 'Exclusão social', 'Humilhação pública', 'Agressão física', 'Ameaças e intimidação', 'Ofensas ou perseguição online'],
  // categorias que elevam o aluno a 🔴 risco (e o alerta a prioridade alta) assim que há relato identificado
  tiposGraves: ['Agressão física', 'Ameaças e intimidação', 'Ofensas ou perseguição online', 'Discriminação'],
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

/* ---------- compatibilidade com dados gravados antes da revisão das categorias ---------- */
// Os rótulos genéricos antigos viram categorias atuais ao ler (relatos/check-ins já salvos continuam aparecendo nos filtros e gráficos).
const TIPO_LEGADO = { 'Bullying': 'Outro', 'Cyberbullying': 'Ofensas ou perseguição online' };
// Um check-in antigo pode ter sido salvo com o campo de ocorrência no formato anterior. O formulário atual não preenche mais esse campo
// (ocorrências agora são contadas pelos relatos); esta é a ÚNICA leitura do formato antigo e pode ser removida quando não houver dados legados.
const tipoAtual = t => TIPO_LEGADO[t] || t;
const ocorrenciaCheckin = c => !!c && (c.ocorrencia === 'Sim' || c.bullying === 'Sim');

/* ---------- Supabase (inicialização segura) ----------
   Se o SDK não carregou (sem rede, bloqueado, <script> ausente) ou o createClient falhar, window.sb fica null
   e o site continua funcionando normalmente com o localStorage. Sempre use: if (EduSense.sb) { ... } */
function iniciarSupabase() {
  try {
    if (w.sb && typeof w.sb.from === 'function') return w.sb;                       // já criado (evita duplicar)
    const lib = w.supabase;
    if (!lib || typeof lib.createClient !== 'function') { console.warn('[EduSense] SDK do Supabase não carregado; seguindo em modo local.'); return null; }
    return lib.createClient(CFG.supabaseUrl, CFG.supabaseKey);
  } catch (e) { console.warn('[EduSense] Falha ao iniciar o Supabase; seguindo em modo local.', e); return null; }
}
w.sb = iniciarSupabase();

/* ---------- storage ---------- */
/* Multi-tenancy no localStorage: dados da escola ficam em "t:<escolaId>:<chave>".
   Fase 2: cada chave vira uma tabela do Supabase com a coluna school_id (e RLS por escola). */
const TENANT_KEYS = ['checkins', 'relatos', 'avaliacoes', 'ultimaAvaliacao', 'escolaConfig', 'alertasVistos', 'ultimoHumor', 'historicoHumor'];
const isTenantKey = k => TENANT_KEYS.indexOf(k) !== -1 || String(k).indexOf('turmaAlunos_') === 0;
const tenantId = () => { try { return localStorage.getItem('escolaId') || ''; } catch (e) { return ''; } };
const tkey = (k, id) => { id = id === undefined ? tenantId() : id; return (id && isTenantKey(k)) ? 't:' + id + ':' + k : k; };
// SUPABASE: cada get/set abaixo vira select/upsert na tabela correspondente, sempre filtrando por school_id (RLS garante o isolamento).
const Store = {
  get(k, d) { try { const v = localStorage.getItem(tkey(k)); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(tkey(k), JSON.stringify(v)); return true; } catch (e) { return false; } },
  str(k) { try { return localStorage.getItem(tkey(k)); } catch (e) { return null; } },
  setStr(k, v) { try { localStorage.setItem(tkey(k), v); } catch (e) {} },
  del(k) { try { localStorage.removeItem(tkey(k)); } catch (e) {} },
  getDe(id, k, d) { try { const v = localStorage.getItem(tkey(k, id)); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },   // lê dados de OUTRA escola (uso interno)
  keys() {
    const id = tenantId(), p = id ? 't:' + id + ':' : '';
    try {
      return Object.keys(localStorage).reduce((a, k) => {
        if (k.indexOf('t:') === 0) { if (p && k.indexOf(p) === 0) a.push(k.slice(p.length)); }
        else if (!(id && isTenantKey(k))) a.push(k);
        return a;
      }, []);
    } catch (e) { return []; }
  }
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

/* ---------- escolas (multi-tenancy) — Fase 2: tabela `schools` do Supabase ---------- */
const DEMO_ESCOLA = { id: 'demo', nome: 'Escola Demonstração', plano: 'pequeno', ativa: true, demo: true, codigoCoord: '', codigoProf: '', codigoAluno: '' };
const todasTurmasPossiveis = () => {
  const r = [];
  CFG.series.forEach(s => CFG.letras.forEach(l => r.push(s + l)));
  CFG.serieEM.forEach(s => CFG.letrasEM.forEach(l => r.push(s + 'EM' + l)));
  return r;
};
// SUPABASE: tabela `schools`. listar/get/porCodigo* viram selects; criar/setAtiva só rodam no servidor (Edge Function).
const Escolas = {
  listar() {
    const l = Store.get('escolas', []); if (!Array.isArray(l)) return [];
    let m = false;   // escolas ativadas antes do perfil Professor ganham o código PROF-#### (mesmos 4 dígitos do COORD-####)
    l.forEach(e => { if (!e.codigoProf && e.codigoCoord) { e.codigoProf = 'PROF-' + String(e.codigoCoord).replace(/^COORD-/, ''); m = true; } });
    if (m) Store.set('escolas', l);
    return l;
  },
  get(id) { if (id === 'demo') return DEMO_ESCOLA; return Escolas.listar().find(e => e.id === id) || null; },
  atual() { return Escolas.get(tenantId()); },
  porCodigoCoord(c) { c = String(c || '').trim().toUpperCase(); return c ? (Escolas.listar().find(e => e.codigoCoord === c) || null) : null; },
  porCodigoProf(c) { c = String(c || '').trim().toUpperCase(); return c ? (Escolas.listar().find(e => e.codigoProf === c) || null) : null; },
  porCodigoAluno(c) { c = String(c || '').trim().toUpperCase(); return c ? (Escolas.listar().find(e => e.codigoAluno === c) || null) : null; },
  limite(e) { const p = CFG.planos[(e || {}).plano]; return p ? p.limite : CFG.planos.pequeno.limite; },
  contarAlunos(id) { let n = 0; todasTurmasPossiveis().forEach(k => { n += (Store.getDe(id, 'turmaAlunos_' + k, []) || []).length; }); return n; },
  turmasDe(id) {   // turmas que a escola atende (6º–9º; Ensino Médio se ativado ou se já tiver alunos)
    const cfg = Store.getDe(id, 'escolaConfig', {}) || {};
    const base = [], em = [];
    CFG.series.forEach(s => CFG.letras.forEach(l => base.push(s + l)));
    CFG.serieEM.forEach(s => CFG.letrasEM.forEach(l => em.push(s + 'EM' + l)));
    const temEM = !!cfg.ensinoMedio || em.some(k => (Store.getDe(id, 'turmaAlunos_' + k, []) || []).length > 0);
    return temEM ? base.concat(em) : base;
  },
  criar(nome, plano) {   // SUPABASE: insert em `schools` via Edge Function protegida (gera os códigos no servidor)
    nome = String(nome || '').trim();
    if (nome.length < 3) throw new Error('Informe o nome da escola.');
    if (!CFG.planos[plano]) throw new Error('Plano inválido.');
    const l = Escolas.listar();
    let n; do { n = String(Math.floor(1000 + Math.random() * 9000)); } while (l.some(e => e.codigoCoord === 'COORD-' + n));
    const e = { id: 'esc_' + uid(), nome, plano, ativa: true, codigoCoord: 'COORD-' + n, codigoProf: 'PROF-' + n, codigoAluno: 'EDU-' + n, criadaEm: agora() };
    l.push(e); Store.set('escolas', l);
    return e;
  },
  setAtiva(id, v) {
    const l = Escolas.listar(); const e = l.find(x => x.id === id); if (!e) return false;
    e.ativa = !!v; Store.set('escolas', l); return true;
  }
};

/* painel do fundador: gera licença (códigos) depois que a escola pagar.
   ATENÇÃO: a senha mestra abaixo fica visível no código do site. Serve só para o protótipo;
   na Fase 2 a criação de escolas passa a ser uma função protegida no servidor (Supabase). */
// SUPABASE: substituir por login de administrador (role 'owner') e chamadas à Edge Function; nada de senha no código.
const Admin = {
  _ok: false,
  entrar(senha) { Admin._ok = String(senha || '').trim() === CFG.adminSenha; return Admin._ok; },
  autenticado() { return Admin._ok; },
  criarEscola(nome, plano) { if (!Admin._ok) throw new Error('Acesso restrito.'); return Escolas.criar(nome, plano); },
  listar() { return Admin._ok ? Escolas.listar().map(e => Object.assign({}, e, { alunos: Escolas.contarAlunos(e.id) })) : []; },
  setAtiva(id, v) { if (!Admin._ok) throw new Error('Acesso restrito.'); return Escolas.setAtiva(id, v); }
};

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
    if (TIPO_LEGADO[r.tipo]) { r.tipo = TIPO_LEGADO[r.tipo]; m = true; }
  });
  if (m) Store.set('relatos', arr);
  return arr;
}
const saveRelatos = a => Store.set('relatos', a);
function getCheckins() {
  const v = Store.get('checkins', []); if (!Array.isArray(v)) return [];
  v.forEach(c => { if (c && TIPO_LEGADO[c.tipo]) c.tipo = TIPO_LEGADO[c.tipo]; });
  return v;
}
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
  getCheckins().forEach(k => { if (ocorrenciaCheckin(k) && k.local) c[k.local] = (c[k.local] || 0) + 1; });
  return c;
}
function gerarAlertas() {
  const out = [];
  todosAlunos().forEach(a => {
    if (a.status === 'risco') out.push({ id: 'risco:' + a.turma + ':' + a.nome, nivel: 'alto', tipo: 'Aluno em risco', titulo: a.nome + ' está marcado como risco', desc: 'Turma ' + nomeTurma(a.turma) + ' · abra a ficha para ver o histórico.', quando: '', ts: 0, link: 'aluno.html?nome=' + encodeURIComponent(a.nome) + '&turma=' + a.turma });
  });
  const checkins = getCheckins();
  checkins.forEach(c => {
    if (ocorrenciaCheckin(c) || HUM_RUINS.includes(c.humor) || c.seguro === 'Não') {
      const partes = [ocorrenciaCheckin(c) ? 'Relatou uma ocorrência' + (c.tipo ? ' (' + c.tipo + ')' : '') : '', c.local ? 'Local: ' + c.local : '', c.seguro === 'Não' ? 'Não se sentiu seguro' : '', c.conversar === 'Sim' ? 'Quer conversar com alguém' : ''].filter(Boolean);
      out.push({ id: 'checkin:' + c.nome + ':' + c.dataHora, nivel: ocorrenciaCheckin(c) ? 'alto' : 'medio', tipo: 'Check-in', titulo: c.nome + ' registrou um check-in de atenção', desc: partes.join(' · ') || 'Humor ' + c.humor, quando: c.dataHora, ts: ts(c.dataHora), link: fichaLink(c.nome, c.email) });
    }
  });
  getRelatos().filter(r => r.status === 'Novo').forEach(r => {
    out.push({ id: 'relato:' + r.id, nivel: (r.conversar || CFG.tiposGraves.includes(r.tipo)) ? 'alto' : 'medio', tipo: 'Relato', titulo: 'Novo relato: ' + r.tipo, desc: (r.anonimo ? 'Anônimo' : r.nome) + ' · ' + (r.local || 'local não informado') + (r.conversar ? ' · pediu conversa' : ''), quando: r.dataHora, ts: ts(r.dataHora), link: 'relatos.html' });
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

/* nível do aluno depois de um relato IDENTIFICADO (a regra só sobe o nível, nunca rebaixa):
   • categoria grave (CFG.tiposGraves: agressão física, ameaças e intimidação, ofensas/perseguição online, discriminação)
     ou pedido de conversa                                                   -> 🔴 risco
   • demais categorias (agressão verbal, apelidos ofensivos, humilhação pública, exclusão social, outro) -> 🟡 observação
   • reincidência (outro relato identificado do mesmo aluno em 14 dias)       -> 🔴 risco */
function statusAposRelato(u, relato) {
  if (CFG.tiposGraves.indexOf(tipoAtual(relato.tipo)) !== -1 || relato.conversar) return 'risco';
  const anteriores = getRelatos().filter(r => !r.anonimo && ehDoUsuario(r, u) && r.id !== relato.id && diasAtras(r.dataHora) !== null && diasAtras(r.dataHora) <= 14).length;
  return anteriores >= 1 ? 'risco' : 'obs';
}

/* ---------- visão do PROFESSOR: só dados agregados e operacionais ----------
   Nunca devolve nome de aluno, e-mail, texto de relato nem pedido de conversa: esses dados são exclusivos da coordenação.
   SUPABASE: na Fase 2 isto vira uma VIEW/RPC (ex.: `vw_clima_professor`) e o papel 'professor' não recebe SELECT em `reports`/`checkins`. */
const VisaoProfessor = {
  ocorrencias(dias) {
    const dentro = x => { const d = diasAtras(x); return d !== null && d <= dias; };
    const itens = [];
    getRelatos().forEach(r => { if (dentro(r.dataHora)) itens.push({ local: r.local || 'Local não informado', tipo: tipoAtual(r.tipo) || 'Outro', sala: r.sala || '' }); });
    getCheckins().forEach(c => { if (ocorrenciaCheckin(c) && dentro(c.dataHora)) itens.push({ local: c.local || 'Local não informado', tipo: tipoAtual(c.tipo) || 'Outro', sala: c.sala || '' }); });
    const loc = {}, tip = {}, sal = {};
    itens.forEach(i => {
      const l = loc[i.local] = loc[i.local] || { local: i.local, qtd: 0, tipos: {} };
      l.qtd++; l.tipos[i.tipo] = (l.tipos[i.tipo] || 0) + 1;
      tip[i.tipo] = (tip[i.tipo] || 0) + 1;
      if (i.sala) sal[i.sala] = (sal[i.sala] || 0) + 1;
    });
    const ord = o => Object.keys(o).map(k => [k, o[k]]).sort((a, b) => b[1] - a[1]);
    return {
      total: itens.length,
      porLocal: Object.keys(loc).map(k => ({ local: k, qtd: loc[k].qtd, tipos: ord(loc[k].tipos) })).sort((a, b) => b.qtd - a.qtd),
      porTipo: ord(tip),
      porSala: ord(sal)
    };
  },
  // humor médio por turma; só aparece com pelo menos `minimo` alunos diferentes (evita expor um aluno isolado)
  clima(dias, minimo) {
    const dentro = x => { const d = diasAtras(x); return d !== null && d <= dias; };
    const alunos = todosAlunos();
    const turmaDe = c => { const a = alunos.find(x => (c.email && x.email && lower(x.email) === lower(c.email)) || lower(x.nome) === lower(c.nome)); return a ? a.turma : ''; };
    const por = {};
    getCheckins().filter(c => dentro(c.dataHora)).forEach(c => {
      const t = turmaDe(c); if (!t) return;
      const g = por[t] = por[t] || { pessoas: {}, soma: 0, n: 0 };
      g.pessoas[lower(c.email || c.nome)] = 1; g.soma += pontosHumor(c.humor); g.n++;
    });
    return turmaKeys().filter(k => por[k]).map(k => {
      const pessoas = Object.keys(por[k].pessoas).length;
      return { turma: k, pessoas, media: Math.round(por[k].soma / por[k].n), ok: pessoas >= (minimo || 3) };
    });
  }
};

/* ---------- EduSense AI (assistentes) — 100% no navegador agora; pronto para LLM real na Fase 2 ---------- */
const pl = (n, s, p) => n + ' ' + (n === 1 ? s : p);

const EduSenseAI = {
  /* ========== Aluno: apoio motivacional e bem-estar ========== */
  opcoes: [
    { id: 'motivacao', rot: '📚 Preciso de motivação para estudar' },
    { id: 'sobrecarga', rot: '😮‍💨 Estou me sentindo sobrecarregado(a)' },
    { id: 'conflitos', rot: '🤝 Como lidar com conflitos na escola?' },
    { id: 'ajuda', rot: '💜 Estou mal e preciso de ajuda' }
  ],
  contextoAluno(u) {
    const dentro = x => { const d = diasAtras(x); return d !== null && d <= 7; };
    const todos = getCheckins().filter(c => ehDoUsuario(c, u));
    const rec = todos.filter(c => dentro(c.dataHora));
    const ult = todos.length ? todos[todos.length - 1] : null;
    const media = rec.length ? Math.round(rec.reduce((t, c) => t + pontosHumor(c.humor), 0) / rec.length) : null;
    const humorMuitoBaixo = rec.some(c => c.humor === '😢');
    const inseguro = rec.some(c => c.seguro === 'Não');
    const ocorrenciaRecente = rec.some(c => ocorrenciaCheckin(c)) || getRelatos().some(r => !r.anonimo && ehDoUsuario(r, u) && dentro(r.dataHora));   // ocorrências agora são relatadas na aba Relato
    let tom = 'inicio';
    if (ult) { const m = media !== null ? media : pontosHumor(ult.humor); tom = m >= 75 ? 'positivo' : m >= 55 ? 'neutro' : 'acolhedor'; }
    return { total: todos.length, media, ultimo: ult ? ult.humor : null, tom, humorMuitoBaixo, inseguro, ocorrenciaRecente, sensivel: humorMuitoBaixo || ocorrenciaRecente || inseguro };
  },
  saudacao(ctx) {
    return ({
      positivo: 'Você tem se sentido bem nos últimos dias, que ótimo! Como posso te ajudar hoje?',
      neutro: 'Como posso te ajudar hoje? Escolha uma opção abaixo.',
      acolhedor: 'Percebi que seus últimos dias não foram fáceis. Estou aqui para ajudar no que precisar, no seu ritmo.',
      inicio: 'Faça um check-in para eu entender melhor como você está, ou escolha uma opção abaixo.'
    })[ctx.tom];
  },
  respostas: {
    motivacao: {
      positivo: { t: 'Aproveite essa boa fase! 🚀', p: 'Sua energia está em alta, então vale transformá-la em hábito.', s: ['Escolha uma matéria e estude 25 minutos sem celular, depois descanse 5.', 'Anote 3 metas pequenas para hoje e marque cada uma que cumprir.', 'Compartilhe uma dica de estudo com um colega, ensinar também ajuda a fixar.'] },
      neutro: { t: 'Comece pequeno 🌱', p: 'Dias normais também contam. Motivação costuma aparecer depois que a gente começa.', s: ['Escolha só uma tarefa e prometa a si mesmo 10 minutos nela.', 'Deixe o celular em outro cômodo durante o estudo.', 'Ao terminar, faça algo de que você gosta como recompensa.'] },
      acolhedor: { t: 'Sem pressão, um passo de cada vez 💜', p: 'Imagino que estudar esteja pesado agora, e tudo bem não render como sempre. Você não precisa dar conta de tudo hoje.', s: ['Escolha a menor tarefa possível e faça só 10 minutos.', 'Se estiver muito atrasado(a), converse com um professor sobre um plano mais leve.', 'Descansar e dormir bem também é parte de estudar.'] }
    },
    sobrecarga: {
      positivo: { t: 'Organizar ajuda a respirar 🧭', p: 'Mesmo em dias bons, o excesso de tarefas pesa. Vamos desmontar a pilha.', s: ['Escreva tudo o que precisa fazer em uma lista.', 'Marque no máximo 3 prioridades para hoje, o resto fica para depois.', 'Peça ajuda ou mais prazo quando algo não couber.'] },
      neutro: { t: 'Vamos desacelerar um pouco 🌬️', p: 'Sentir-se sobrecarregado(a) é comum e passa quando dividimos o problema.', s: ['Respire fundo 5 vezes: inspire contando 4, solte contando 6.', 'Liste o que é urgente e o que pode esperar.', 'Converse com um professor ou com alguém de confiança sobre o que está pesado.'] },
      acolhedor: { t: 'Faz sentido você estar assim 💜', p: 'Quando os dias já estão difíceis, qualquer cobrança parece maior. O que você sente é válido, e você não precisa carregar isso sozinho(a).', s: ['Faça uma pausa agora: água, respiração lenta, um pouco de ar fresco.', 'Escolha uma única coisa para hoje, só uma.', 'Conte a um adulto de confiança ou à coordenação como você está.'] }
    },
    conflitos: {
      positivo: { t: 'Conflitos têm saída 🤝', p: 'Conversar com calma costuma resolver mais do que parece.', s: ['Espere a raiva baixar antes de falar, respire e conte até 10.', 'Use frases com "eu": "Eu me senti mal quando…" em vez de acusações.', 'Se a situação se repetir, procure a coordenação.'] },
      neutro: { t: 'Como lidar com conflitos 🤝', p: 'Nem todo desentendimento é uma agressão, mas todo conflito merece cuidado.', s: ['Evite responder no calor do momento, principalmente nas redes sociais.', 'Explique como você se sentiu, sem culpar a pessoa como um todo.', 'Se houver ameaça, agressão ou repetição, avise um adulto e use o Relato.'] },
      acolhedor: { t: 'Você não precisa enfrentar isso sozinho(a) 💜', p: 'Conflitos pesam ainda mais quando já estamos mal. Cuidar de você vem primeiro.', s: ['Afaste-se da situação se estiver difícil e vá para perto de pessoas que te fazem bem.', 'Conte a um adulto de confiança o que está acontecendo.', 'Se for repetido ou machucar, faça um Relato (pode ser anônimo) para a coordenação agir.'] }
    }
  },
  responder(id, ctx) {
    if (id === 'ajuda') return { sensivel: true };
    const grupo = this.respostas[id]; if (!grupo) return null;
    const r = grupo[ctx.tom === 'inicio' ? 'neutro' : ctx.tom];
    return { sensivel: false, titulo: r.t, texto: r.p, passos: r.s };
  },
  blocoAcolhimento() {
    return `<div class="ai-care" role="alert">
      <strong>💜 Você não está sozinho(a)</strong>
      <p>O que você está sentindo é importante. O mais importante agora é <b>conversar com um adulto de confiança</b>: alguém da sua família, um professor ou a <b>coordenação da escola</b>.</p>
      <div class="ai-care-btns">
        <a class="btn btn-primary btn-sm" href="relato.html">💬 Pedir para falar com a coordenação</a>
      </div>
      <p class="ai-small">Em perigo imediato, procure um adulto agora ou ligue <b>190</b>. O EduSense Apoio oferece apenas apoio inicial: ele não é uma pessoa e <b>não substitui atendimento psicológico ou médico</b>.</p>
    </div>`;
  },
  renderApoio(el, u) {
    if (!el) return;
    const ctx = this.contextoAluno(u), self = this;
    const nome = String(u.nome || '').split(' ')[0];
    el.innerHTML = `
      <div class="ai-card">
        <div class="ai-head"><h2>💬 EduSense Apoio · Espaço de Bem-Estar</h2><span class="badge b-info">apoio inicial</span></div>
        <p class="ai-sauda"><b>Olá${nome ? ', ' + esc(nome) : ''}!</b> ${esc(self.saudacao(ctx))}</p>
        ${ctx.sensivel ? self.blocoAcolhimento() : ''}
        <div class="ai-opts">${self.opcoes.map(o => `<button type="button" class="btn btn-ghost btn-sm" data-ai="${o.id}">${esc(o.rot)}</button>`).join('')}</div>
        <div class="ai-resp" id="aiResp" aria-live="polite"></div>
        <p class="ai-small">As respostas são geradas automaticamente a partir dos seus check-ins, neste dispositivo. É um apoio inicial e <b>não substitui atendimento psicológico</b>.</p>
      </div>`;
    el.onclick = ev => {
      const b = ev.target.closest('[data-ai]'); if (!b) return;
      const r = self.responder(b.dataset.ai, ctx);
      const out = el.querySelector('#aiResp'); if (!r || !out) return;
      el.querySelectorAll('[data-ai]').forEach(x => x.classList.toggle('selected', x === b));
      out.innerHTML = r.sensivel
        ? self.blocoAcolhimento()
        : `<div class="ai-bubble"><strong>${esc(r.titulo)}</strong><p>${esc(r.texto)}</p><ol>${r.passos.map(p => `<li>${esc(p)}</li>`).join('')}</ol></div>`;
    };
  },

  /* ========== O bonequinho "Edu": assistente flutuante que ajuda ao lado (aluno e coordenação) ========== */
  mascote(id) {
    return `<svg viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="eg${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#818cf8"/><stop offset="1" stop-color="#38bdf8"/></linearGradient></defs>
      <path d="M32 15V9" stroke="#818cf8" stroke-width="3" stroke-linecap="round"/><circle cx="32" cy="7" r="4.2" fill="#f472b6"/>
      <rect x="4" y="30" width="7" height="13" rx="3.5" fill="#6366f1"/><rect x="53" y="30" width="7" height="13" rx="3.5" fill="#6366f1"/>
      <rect x="9" y="15" width="46" height="40" rx="17" fill="url(#eg${id})"/>
      <rect x="15" y="22" width="34" height="25" rx="11" fill="#0f172a" opacity=".93"/>
      <ellipse class="edu-eye" cx="25.5" cy="34" rx="3.2" ry="4.2" fill="#e0f2fe"/><ellipse class="edu-eye" cx="38.5" cy="34" rx="3.2" ry="4.2" fill="#e0f2fe"/>
      <path d="M26 41.5q6 5 12 0" stroke="#e0f2fe" stroke-width="2.4" fill="none" stroke-linecap="round"/>
      <circle cx="20.5" cy="40" r="2.2" fill="#f472b6" opacity=".6"/><circle cx="43.5" cy="40" r="2.2" fill="#f472b6" opacity=".6"/></svg>`;
  },
  montarAssistente(role) {
    if (document.getElementById('eduBot')) return;
    const u = Auth.current(); if (!u) return;
    const self = this, aluno = role === 'aluno';
    const wrap = document.createElement('div'); wrap.id = 'eduBot'; wrap.className = 'edu-bot';
    wrap.innerHTML = `
      <div class="edu-panel hidden" id="eduPanel" role="dialog" aria-label="Assistente Edu">
        <div class="edu-panel-head"><span class="edu-face">${self.mascote('p')}</span>
          <div><strong>Edu</strong><small>${aluno ? 'EduSense Apoio · Espaço de Bem-Estar' : 'Copiloto da coordenação · EduSense AI'}</small></div>
          <button type="button" class="edu-x" id="eduX" aria-label="Fechar">×</button></div>
        <div class="edu-panel-body" id="eduBody"></div>
      </div>
      <div class="edu-tip hidden" id="eduTip"></div>
      <button type="button" class="edu-fab" id="eduFab" aria-label="Abrir o assistente Edu" aria-expanded="false">${self.mascote('f')}<span class="edu-dot hidden" id="eduDot"></span></button>`;
    document.body.appendChild(wrap);
    const $ = id => wrap.querySelector('#' + id);
    const flag = k => { try { return sessionStorage.getItem(k); } catch (e) { return null; } };
    const setFlag = k => { try { sessionStorage.setItem(k, '1'); } catch (e) {} };

    function render() { if (aluno) self.renderApoio($('eduBody'), u); else self.renderResumo($('eduBody')); }
    function abrir() { render(); $('eduPanel').classList.remove('hidden'); $('eduTip').classList.add('hidden'); $('eduDot').classList.add('hidden'); $('eduFab').setAttribute('aria-expanded', 'true'); setFlag('eduTipVisto'); }
    function fechar() { $('eduPanel').classList.add('hidden'); $('eduFab').setAttribute('aria-expanded', 'false'); }
    $('eduFab').addEventListener('click', () => $('eduPanel').classList.contains('hidden') ? abrir() : fechar());
    $('eduX').addEventListener('click', fechar);
    document.addEventListener('keydown', e => { if (e.key === 'Escape') fechar(); });

    function dica(txt) { if (flag('eduTipVisto')) return; const t = $('eduTip'); t.textContent = txt; t.classList.remove('hidden'); setFlag('eduTipVisto'); setTimeout(() => t.classList.add('hidden'), 7000); }

    if (aluno) {
      const checar = forcar => {   // guardrail: humor muito baixo, relato recente ou insegurança abrem o acolhimento sozinhos
        const ctx = self.contextoAluno(u);
        if (!ctx.sensivel) return;
        $('eduDot').classList.remove('hidden');
        if (forcar || !flag('eduCuidado')) { setFlag('eduCuidado'); setTimeout(abrir, 700); }
      };
      checar(false);
      document.addEventListener('checkin-enviado', () => checar(true));
      setTimeout(() => dica('Oi! Eu sou o Edu 👋 Posso te ajudar?'), 2500);
    } else {
      const novos = getRelatos().filter(r => r.status === 'Novo').length, ri = resumo().risco;
      if (novos || ri) $('eduDot').classList.remove('hidden');
      setTimeout(() => dica('Seu resumo da semana está pronto 📊'), 2500);
    }
  },

  /* ========== Coordenação: resumo executivo semanal ========== */
  gerarResumo() {
    const esc_ = Escolas.atual() || {}, cfg = configEscola();
    const nomeEscola = esc_.nome || cfg.nome || 'a escola';
    const r = resumo();
    const dentro = (x, n) => { const d = diasAtras(x); return d !== null && d <= n; };
    const ck = getCheckins(), ck7 = ck.filter(c => dentro(c.dataHora, 7));
    const neg7 = ck7.filter(c => ocorrenciaCheckin(c) || HUM_RUINS.includes(c.humor) || c.seguro === 'Não').length;
    const rel = getRelatos(), rel7 = rel.filter(x => dentro(x.dataHora, 7)), novos = rel.filter(x => x.status === 'Novo');
    const pedidosRel = rel.filter(x => x.conversar && x.status !== 'Resolvido').length;
    const pedidosCk = new Set(ck.filter(c => c.conversar === 'Sim' && dentro(c.dataHora, 14)).map(c => lower(c.email || c.nome))).size;
    const loc = {};
    rel.filter(x => dentro(x.dataHora, 14)).forEach(x => { if (x.local) loc[x.local] = (loc[x.local] || 0) + 1; });
    ck.filter(c => ocorrenciaCheckin(c) && dentro(c.dataHora, 14) && c.local).forEach(c => { loc[c.local] = (loc[c.local] || 0) + 1; });
    const topLoc = Object.entries(loc).sort((a, b) => b[1] - a[1])[0] || null;
    const iso = gerarAlertas().filter(a => a.tipo === 'Isolamento').length;
    const turmas = turmaKeys().map(k => { const al = getTurma(k); const ri = al.filter(a => a.status === 'risco').length, ob = al.filter(a => a.status === 'obs').length; return { k, ri, ob, score: ri * 4 + ob }; }).filter(x => x.score > 0).sort((a, b) => b.score - a.score);
    const fisicas = novos.filter(x => x.tipo === 'Agressão física').length;

    const vazio = !r.total && !ck.length && !rel.length;
    let paragrafo;
    if (vazio) {
      paragrafo = 'Ainda não há dados suficientes para o resumo. Cadastre as turmas e incentive os alunos a fazerem os check-ins diários e a usarem o canal de relatos.';
    } else {
      const pct = r.total ? Math.round(r.bem / r.total * 100) : null;
      const nivel = pct === null ? 'em formação' : (pct >= 85 && r.risco === 0) ? 'estável' : pct >= 70 ? 'estável, com pontos de atenção' : 'que pede atenção prioritária';
      const p = [];
      p.push(r.total ? `${nomeEscola} monitora ${pl(r.total, 'aluno', 'alunos')}: ${pct}% em situação estável, ${r.obs} em observação e ${r.risco} em risco.` : `${nomeEscola} ainda não tem alunos cadastrados nas turmas.`);
      p.push(`Nos últimos 7 dias foram registrados ${pl(ck7.length, 'check-in', 'check-ins')}${ck7.length ? ` (${neg7} com sinais de atenção)` : ''} e ${pl(rel7.length, 'relato', 'relatos')}${novos.length ? `, com ${novos.length} ainda sem tratamento` : ''}.`);
      if (topLoc) p.push(`O local com mais ocorrências nas últimas duas semanas é ${topLoc[0]} (${topLoc[1]}).`);
      if (iso) p.push(`${pl(iso, 'aluno apresenta', 'alunos apresentam')} sequência de check-ins negativos, possível sinal de isolamento.`);
      p.push(`O clima escolar atual é ${nivel}.`);
      paragrafo = p.join(' ');
    }

    const cand = [];
    if (novos.length) cand.push({ score: novos.length * 3 + pedidosRel * 5 + fisicas * 4, titulo: `Responder ${pl(novos.length, 'relato novo', 'relatos novos')}`, detalhe: [pedidosRel ? `${pl(pedidosRel, 'pedido de conversa', 'pedidos de conversa')}` : '', fisicas ? `${pl(fisicas, 'caso de agressão física', 'casos de agressão física')}` : ''].filter(Boolean).join(' e ') || 'Priorize os que pedem conversa.', link: 'relatos.html' });
    if (iso) cand.push({ score: iso * 6, titulo: `Conversar com ${pl(iso, 'aluno', 'alunos')} com check-ins negativos seguidos`, detalhe: 'Abra o Radar para ver quem são e combinar um acolhimento individual.', link: 'radar.html' });
    if (pedidosCk) cand.push({ score: pedidosCk * 5, titulo: `Retornar ${pl(pedidosCk, 'aluno que pediu', 'alunos que pediram')} para conversar`, detalhe: 'Pedidos feitos nos check-ins dos últimos 14 dias.', link: 'radar.html' });
    if (turmas.length) cand.push({ score: turmas[0].score, titulo: `Atenção à turma ${nomeTurma(turmas[0].k)}`, detalhe: `${turmas[0].ri} em risco e ${turmas[0].ob} em observação. Alinhe uma conversa com o orientador e os professores.`, link: 'turmas.html?turma=' + turmas[0].k });
    if (topLoc) cand.push({ score: topLoc[1] * 3, titulo: `Reforçar a supervisão em ${topLoc[0]}`, detalhe: `${pl(topLoc[1], 'ocorrência', 'ocorrências')} nas últimas duas semanas.`, link: 'relatorios.html' });
    const generic = [
      { score: 0, titulo: 'Manter a rotina de check-ins diários', detalhe: 'Reforce com os alunos o uso do check-in e do canal de relatos.', link: 'turmas.html' },
      { score: 0, titulo: 'Revisar o mapa de calor semanalmente', detalhe: 'Compare os locais e registre avaliações dos professores.', link: 'relatorios.html' },
      { score: 0, titulo: 'Conferir os alertas pendentes', detalhe: 'Marque como vistos os já tratados para manter a lista útil.', link: 'alertas.html' }
    ];
    const prioridades = cand.sort((a, b) => b.score - a.score).concat(generic).slice(0, 3);

    const hoje = new Date().toLocaleDateString('pt-BR');
    const texto = `EduSense AI — Resumo da Semana (${hoje})\n${nomeEscola}\n\nPanorama:\n${paragrafo}\n\nPrioridades de ação:\n` +
      prioridades.map((x, i) => `${i + 1}. ${x.titulo}. ${x.detalhe}`).join('\n') +
      '\n\nGerado automaticamente a partir dos dados registrados na plataforma. É um apoio à decisão e não substitui a avaliação da equipe pedagógica. Não contém nomes de alunos.';
    return { vazio, paragrafo, prioridades, texto, contexto: { alunos: r.total, risco: r.risco, obs: r.obs, checkins7: ck7.length, negativos7: neg7, relatos7: rel7.length, relatosNovos: novos.length, localTop: topLoc ? topLoc[0] : null, isolamento: iso } };
  },
  renderResumo(el) {
    if (!el) return;
    const self = this;
    const r = this.gerarResumo();
    el.innerHTML = `
      <div class="card ai-resumo">
        <div class="card-head"><h2>✨ Resumo Inteligente da Semana (EduSense AI)</h2><span class="badge b-info" id="aiOrigem">análise automática</span></div>
        <p class="ai-par" id="aiPar">${esc(r.paragrafo)}</p>
        <h3 style="margin:14px 0 8px;">Top 3 prioridades de ação</h3>
        <ol class="ai-prios">${r.prioridades.map(x => `<li><a href="${esc(x.link)}"><strong>${esc(x.titulo)}</strong></a><span>${esc(x.detalhe)}</span></li>`).join('')}</ol>
        <div class="item-actions" style="margin-top:14px;">
          <button type="button" class="btn btn-primary btn-sm" data-ai-copiar>📋 Copiar briefing</button>
          <button type="button" class="btn btn-ghost btn-sm" data-ai-atualizar>↻ Atualizar</button>
        </div>
        <p class="ai-small">Gerado a partir dos dados da escola, sem nomes de alunos. Apoio à decisão, não substitui a avaliação da equipe pedagógica.</p>
      </div>`;
    el.onclick = async ev => {
      if (ev.target.closest('[data-ai-atualizar]')) { self.renderResumo(el); toast('Resumo atualizado.', 'info'); return; }
      if (ev.target.closest('[data-ai-copiar]')) {
        const ok = await self.copiar(r.texto);
        toast(ok ? 'Briefing copiado! Cole na ata ou envie à direção.' : 'Não foi possível copiar automaticamente.', ok ? 'ok' : 'erro');
      }
    };
    // Fase 2: se houver endpoint de IA configurado, refina o parágrafo (os dados enviados são só agregados, sem nomes)
    if (CFG.aiEndpoint && !r.vazio) {
      this.chamarLLM('resumo_semana', r.contexto).then(txt => {
        const p = el.querySelector('#aiPar'), o = el.querySelector('#aiOrigem');
        if (txt && p) { p.textContent = txt; r.texto = r.texto.replace(r.paragrafo, txt); if (o) o.textContent = 'IA'; }
      });
    }
  },
  async copiar(texto) {
    try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(texto); return true; } } catch (e) {}
    try {
      const ta = document.createElement('textarea'); ta.value = texto; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok;
    } catch (e) { return false; }
  },

  /* ========== Fase 2: LLM real via Edge Function do Supabase (a chave da API fica no SERVIDOR) ========== */
  async chamarLLM(prompt, contexto) {   // SUPABASE: supabase.functions.invoke('ai-assistente', { body: { prompt, contexto } })
    if (!CFG.aiEndpoint) return null;                       // sem endpoint: usa a análise local
    try {
      const token = Store.str('supabaseToken');              // JWT da sessão (Supabase Auth) na Fase 2
      const r = await fetch(CFG.aiEndpoint, {
        method: 'POST',
        headers: Object.assign({ 'Content-Type': 'application/json' }, token ? { Authorization: 'Bearer ' + token } : {}),
        body: JSON.stringify({ prompt, contexto })           // somente dados agregados/anônimos
      });
      if (!r.ok) return null;
      const j = await r.json();
      return (j && typeof j.texto === 'string') ? j.texto : null;
    } catch (e) { return null; }
  }
};
const gerarResumoIA = () => EduSenseAI.gerarResumo();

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
const SESSAO = ['usuarioLogado', 'tipoUsuario', 'usuarioEmail', 'turmaAluno', 'escolaId'];
const Auth = {
  current() {
    const nome = Store.str('usuarioLogado'), tipo = Store.str('tipoUsuario');
    if (!nome || !tipo) return null;
    return { nome, tipo, email: Store.str('usuarioEmail') || '', turma: Store.str('turmaAluno') || '', escolaId: Store.str('escolaId') || '' };
  },
  start(u) {   // grava a sessão; escolaId primeiro, pois define em qual "escola" os próximos dados são gravados
    if (u.escolaId) Store.setStr('escolaId', u.escolaId); else Store.del('escolaId');
    Store.setStr('usuarioLogado', u.nome); Store.setStr('tipoUsuario', u.tipo); Store.setStr('usuarioEmail', u.email || '');
    if (u.tipo === 'aluno' && u.turma) Store.setStr('turmaAluno', u.turma); else Store.del('turmaAluno');
  },
  logout() { Admin._ok = false; SESSAO.forEach(Store.del); location.href = 'login.html'; },
  home(x) {   // aceita o usuário ou só o tipo
    const tipo = typeof x === 'string' ? x : (x && x.tipo);
    if (tipo === 'coordenador') return 'escola-dashboard.html';
    if (tipo === 'professor') return 'professor-dashboard.html';
    if (typeof x === 'object' && x && !x.escolaId) return 'vincular-escola.html';
    return 'aluno-checkin.html';
  },
  // páginas que cada perfil pode abrir via ?next= depois do login (evita redirecionar para uma tela de outro perfil)
  AREAS: {
    coordenador: /^(escola-dashboard|alertas|relatos|radar|turmas|turma|relatorios|configuracoes|aluno|professor-avaliacao)\.html/i,
    professor: /^(professor-dashboard|professor-turmas|professor-avaliacao)\.html/i,
    aluno: /^(aluno-dashboard|aluno-checkin|aluno-configuracoes|relato)\.html/i
  },
  destinoApos(user, next) {
    const ok = next && /^[a-z0-9-]+\.html(\?[^\s]*)?$/i.test(next);
    const area = Auth.AREAS[user.tipo];
    return (ok && user.escolaId && area && area.test(next)) ? next : Auth.home(user);
  },
  async register(d) {
    const nome = (d.nome || '').trim(), email = lower(d.email);
    if (nome.length < 3) return { ok: false, cod: 'nome', erro: 'Informe seu nome completo.' };
    if (!validEmail(email)) return { ok: false, cod: 'email', erro: 'Informe um e-mail válido.' };
    if (['aluno', 'professor', 'coordenador'].indexOf(d.tipo) === -1) return { ok: false, cod: 'tipo', erro: 'Escolha o seu perfil.' };
    let escola = null;
    if (d.tipo === 'coordenador') {
      escola = Escolas.porCodigoCoord(d.codigo);
      if (!escola) return { ok: false, cod: 'codigo', erro: 'Código da coordenação inválido. Use o código COORD-0000 fornecido ao ativar a escola.' };
      if (!escola.ativa) return { ok: false, cod: 'inativa', erro: 'A assinatura desta escola está inativa. Fale com a equipe EduSense.' };
    } else if (d.tipo === 'professor') {
      escola = Escolas.porCodigoProf(d.codigo);
      if (!escola) return { ok: false, cod: 'codigoProf', erro: 'Código do professor inválido. Peça o código PROF-0000 à coordenação da sua escola.' };
      if (!escola.ativa) return { ok: false, cod: 'inativa', erro: 'A assinatura desta escola está inativa. Fale com a coordenação ou com a equipe EduSense.' };
    } else {   // aluno: o código da escola e a turma são validados já no cadastro (1 etapa)
      const v = Auth.validarCodigoAluno(d.codigo);
      if (!v.ok) return v;
      if (!d.turma || v.turmas.indexOf(d.turma) === -1) return { ok: false, cod: 'turma', erro: 'Selecione a sua turma.' };
      escola = v.escola;
    }
    if ((d.senha || '').length < 6) return { ok: false, cod: 'senhaCurta', erro: 'A senha precisa ter pelo menos 6 caracteres.' };
    if (d.senha !== d.confirmar) return { ok: false, cod: 'senhaDif', erro: 'As senhas não conferem.' };
    if (!d.aceite) return { ok: false, cod: 'aceite', erro: 'Aceite a Política de Privacidade para continuar.' };
    const users = Store.get('usuarios', []);
    if (users.some(u => u.email === email)) return { ok: false, cod: 'existe', erro: 'Já existe uma conta com este e-mail. Use "Entrar".' };
    if (d.tipo === 'aluno' && Escolas.contarAlunos(escola.id) >= Escolas.limite(escola)) return { ok: false, cod: 'limite', erro: 'A escola atingiu o limite de alunos do plano contratado. Avise a coordenação.' };
    const user = { id: uid(), nome, email, tipo: d.tipo, escolaId: escola.id, turma: d.tipo === 'aluno' ? d.turma : '', senhaHash: await hashSenha(d.senha), criadoEm: agora() };
    users.push(user); Store.set('usuarios', users);   // SUPABASE: supabase.auth.signUp + insert em `profiles` (school_id, turma)
    Auth.start(user);
    if (user.tipo === 'aluno') adicionarAlunoTurma(user.turma, { nome, email, status: 'bem' });   // aluno já entra na turma da escola
    return { ok: true, user };
  },
  async login(d) {
    const email = lower(d.email);
    if (!validEmail(email) || !d.senha) return { ok: false, cod: 'vazio', erro: 'Informe e-mail e senha.' };
    const user = Store.get('usuarios', []).find(u => u.email === email && u.tipo === d.tipo);
    if (!user || user.senhaHash !== await hashSenha(d.senha)) return { ok: false, cod: 'cred', erro: 'E-mail ou senha incorretos (confira também se escolheu o perfil certo).' };
    if (user.escolaId) {
      const e = Escolas.get(user.escolaId);
      if (!e) return { ok: false, cod: 'semEscola', erro: 'Não encontramos a escola desta conta neste dispositivo.' };
      if (!e.ativa) return { ok: false, cod: 'inativa', erro: 'A assinatura desta escola está inativa. Fale com a coordenação ou com a equipe EduSense.' };
    }
    Auth.start(user);
    if (user.tipo === 'aluno' && user.escolaId && user.turma) adicionarAlunoTurma(user.turma, { nome: user.nome, email: user.email, status: 'bem' });
    return { ok: true, user };
  },
  validarCodigoAluno(codigo) {
    const e = Escolas.porCodigoAluno(codigo);
    if (!e) return { ok: false, cod: 'codigoAluno', erro: 'Código da escola inválido. Confira com a coordenação (formato EDU-0000).' };
    if (!e.ativa) return { ok: false, cod: 'inativa', erro: 'Esta escola está com a assinatura inativa. Fale com a coordenação.' };
    return { ok: true, escola: e, turmas: Escolas.turmasDe(e.id) };
  },
  vincularAluno(codigo, turma) {
    const u = Auth.current();
    if (!u || u.tipo !== 'aluno') return { ok: false, cod: 'sessao', erro: 'Faça login como aluno para continuar.' };
    const v = Auth.validarCodigoAluno(codigo); if (!v.ok) return v;
    if (!turma || v.turmas.indexOf(turma) === -1) return { ok: false, cod: 'turma', erro: 'Selecione a sua turma.' };
    if (Escolas.contarAlunos(v.escola.id) >= Escolas.limite(v.escola)) return { ok: false, cod: 'limite', erro: 'A escola atingiu o limite de alunos do plano contratado. Avise a coordenação.' };
    const users = Store.get('usuarios', []);
    const i = users.findIndex(x => x.tipo === 'aluno' && x.email === lower(u.email));
    if (i === -1) return { ok: false, cod: 'sessao', erro: 'Conta não encontrada. Faça login novamente.' };
    users[i].escolaId = v.escola.id; users[i].turma = turma; Store.set('usuarios', users);
    Auth.start(users[i]);
    adicionarAlunoTurma(turma, { nome: u.nome, email: u.email, status: 'bem' });   // já grava na escola recém-vinculada
    return { ok: true, escola: v.escola, user: users[i] };
  },
  demo(tipo) {   // modo demonstração: sem código, numa escola de testes isolada ("demo")
    const MODELOS = { coordenador: ['coordenacao@demo.edusense.app', 'Coordenação Demo'], professor: ['professor@demo.edusense.app', 'Professor Demo'], aluno: ['aluno@demo.edusense.app', 'Aluno Demo'] };
    if (!MODELOS[tipo]) tipo = 'aluno';
    const users = Store.get('usuarios', []);
    const email = MODELOS[tipo][0];
    let u = users.find(x => x.email === email);
    if (!u) {
      u = { id: uid(), nome: MODELOS[tipo][1], email, tipo, turma: tipo === 'aluno' ? '6A' : '', senhaHash: 'demo', criadoEm: agora(), demo: true };
      users.push(u);
    }
    u.escolaId = 'demo'; Store.set('usuarios', users);
    Auth.start(u);
    if (u.tipo === 'aluno') adicionarAlunoTurma(u.turma, { nome: u.nome, email: u.email, status: 'bem' });
    return u;
  }
};

/* ---------- contato comercial: pedido de demonstração / piloto ---------- */
async function enviarSolicitacao(d) {
  const lista = Store.get('solicitacoesDemo', []);   // SUPABASE: insert em `leads`
  const item = { id: uid(), nome: d.nome, escola: d.escola, cargo: d.cargo, contato: d.contato, idioma: d.idioma || 'pt', dataHora: agora() };
  lista.push(item); Store.set('solicitacoesDemo', lista);   // cópia local (Fase 2: tabela `leads`)
  const corpo = 'Nome: ' + d.nome + '\nEscola: ' + d.escola + '\nCargo: ' + d.cargo + '\nContato: ' + d.contato + '\nIdioma: ' + (d.idioma || 'pt');
  const mail = mailto(CFG.emailContato, 'EduSense — pedido de demonstração / piloto', corpo);
  if (!CFG.formEndpoint) return { ok: true, enviado: false, mailto: mail };
  try {
    const r = await fetch(CFG.formEndpoint, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({ _subject: 'EduSense — pedido de demonstração / piloto gratuito', _template: 'table', nome: d.nome, escola: d.escola, cargo: d.cargo, contato: d.contato, idioma: d.idioma || 'pt', data: item.dataHora })
    });
    let j = null; try { j = await r.json(); } catch (e) {}
    const falhou = !r.ok || (j && (j.success === 'false' || j.success === false));
    return { ok: true, enviado: !falhou, mailto: mail };
  } catch (e) { return { ok: true, enviado: false, mailto: mail }; }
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
/* perfil "efetivo" da tela: páginas com data-role="equipe" servem coordenação E professor, cada um com o seu menu */
function papelEfetivo() {
  const r = document.body.dataset.role;
  if (r === 'equipe') { const u = Auth.current(); return u && u.tipo === 'professor' ? 'prof' : 'coord'; }
  return r;
}
function buildShell() {
  const role = papelEfetivo(), main = document.getElementById('page');
  if (!main || (role !== 'coord' && role !== 'aluno' && role !== 'prof')) return;
  const u = Auth.current() || { nome: 'Visitante', email: '', tipo: '' };
  const ativo = (role === 'prof' && document.body.dataset.navProf) || document.body.dataset.nav || '', titulo = document.body.dataset.title || '';
  const wrap = document.createElement('div'); wrap.className = 'app app-' + (role === 'aluno' ? 'aluno' : 'coord') + (role === 'prof' ? ' app-prof' : '');
  const rotuloPerfil = role === 'coord' ? 'Coordenação' : role === 'prof' ? 'Professor(a)' : 'Aluno';
  const userChip = `<div class="user-chip"><span class="avatar">${esc(initials(u.nome))}</span><span class="user-info"><strong>${esc(u.nome)}</strong><small>${esc(u.email || rotuloPerfil)}</small></span></div>`;
  const sair = `<button class="btn btn-ghost btn-sm" id="btnSair" title="Sair">${icon('out')}<span class="lbl">Sair</span></button>`;
  const temaBtn = `<button class="btn btn-ghost btn-sm" data-theme-toggle></button>`;

  if (role === 'coord' || role === 'prof') {
    let links, rodape;
    if (role === 'coord') {
      const novos = getRelatos().filter(r => r.status === 'Novo').length;
      const al = resumo().risco;   // selo de Alertas = alunos em nível Risco
      links = [
        ['escola-dashboard.html', 'dashboard', 'Dashboard', 0], ['alertas.html', 'bell', 'Alertas', al], ['relatos.html', 'msg', 'Relatos', novos],
        ['radar.html', 'radar', 'Radar', 0], ['turmas.html', 'users', 'Turmas', 0], ['relatorios.html', 'chart', 'Relatórios', 0], ['configuracoes.html', 'settings', 'Configurações', 0]
      ];
      rodape = '🔒 LGPD · Privacy by Design';
    } else {   // professor: nenhum selo/contagem de relatos ou alunos em risco (dados da coordenação)
      links = [['professor-dashboard.html', 'dashboard', 'Painel da sala', 0], ['professor-turmas.html', 'users', 'Turmas e alunos', 0], ['professor-avaliacao.html', 'edit', 'Avaliar aluno', 0]];
      rodape = '🔒 LGPD · acesso de professor (dados agregados)';
    }
    const cfgEscola = Store.get('escolaConfig', {});
    const home = links[0][0];
    wrap.innerHTML = `
      <div class="scrim"></div>
      <aside class="sidebar" id="sidebar">
        <a class="brand" href="${home}" aria-label="EduSense">${logoHTML(34)}</a>
        <nav class="nav" aria-label="Navegação principal">${links.map(l => `<a href="${l[0]}" class="${ativo === l[0].replace('.html', '') ? 'active' : ''}">${icon(l[1])}<span>${l[2]}</span>${l[3] ? `<span class="count">${l[3] > 99 ? '99+' : l[3]}</span>` : ''}</a>`).join('')}</nav>
        <div class="sidebar-foot"><strong>${esc((Escolas.atual() || {}).nome || cfgEscola.nome || 'Sua escola')}</strong><br>${rodape}</div>
      </aside>
      <div class="content">
        <header class="topbar"><button class="btn btn-ghost btn-sm menu-btn" id="btnMenu" aria-label="Abrir menu">${icon('menu')}</button><div class="topbar-title">${esc(titulo)}</div><div class="topbar-right">${temaBtn}${userChip}${sair}</div></header>
      </div>`;
    wrap.querySelector('.content').appendChild(main);
  } else {
    const tabs = [['aluno-dashboard.html', 'home', 'Início'], ['aluno-checkin.html', 'check', 'Check-in'], ['relato.html', 'shield', 'Relato'], ['aluno-configuracoes.html', 'settings', 'Configurações']];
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
// quem pode abrir cada tipo de tela (data-role). "equipe" = coordenação e professor.
const PAPEIS = { coord: ['coordenador'], prof: ['professor'], equipe: ['coordenador', 'professor'], aluno: ['aluno'], setup: ['aluno'] };
function guard() {
  const role = document.body.dataset.role;
  if (!PAPEIS[role]) return true;   // páginas públicas
  const u = Auth.current();
  if (!u) { location.replace('login.html?next=' + encodeURIComponent(location.pathname.split('/').pop() + location.search)); return false; }
  if (PAPEIS[role].indexOf(u.tipo) === -1) { location.replace(Auth.home(u)); return false; }   // perfil errado: volta para a casa do próprio perfil
  if (role === 'setup') { if (u.escolaId) { location.replace(Auth.home(u)); return false; } return true; }   // tela de vínculo do aluno
  if (!u.escolaId) {   // aluno sem escola vai para o vínculo; conta de coordenação/professor sem escola precisa entrar de novo
    if (u.tipo === 'aluno') { location.replace('vincular-escola.html'); return false; }
    SESSAO.forEach(Store.del); location.replace('login.html?msg=semescola'); return false;
  }
  const e = Escolas.get(u.escolaId);
  if (!e || !e.ativa) { SESSAO.forEach(Store.del); location.replace('login.html?msg=' + (e ? 'inativa' : 'semescola')); return false; }
  return true;
}
let bloqueado = false;   // true quando a guarda redirecionou (login/vínculo): os scripts das páginas não devem rodar
function boot() {
  if (!guard()) { bloqueado = true; return; }
  try {
    buildShell();
    const papel = papelEfetivo();   // o assistente Edu existe para aluno e coordenação; professor não recebe resumos da coordenação
    if (papel === 'coord' || papel === 'aluno') EduSenseAI.montarAssistente(papel);
    document.querySelectorAll('[data-theme-toggle]').forEach(b => b.addEventListener('click', alternarTema));
    atualizarBotoesTema();
    document.querySelectorAll('[data-contact]').forEach(a => { a.href = 'mailto:' + CFG.emailContato; if (!a.dataset.keep) a.textContent = CFG.emailContato; });
  } catch (e) {
    console.error('[EduSense] Erro na inicialização da página:', e);
  } finally {
    document.body.classList.add('ready');   // a página nunca fica em branco por causa de um erro no shell/assistente
  }
}
function ready(fn) { if (document.readyState !== 'loading') fn(); else document.addEventListener('DOMContentLoaded', fn); }
ready(boot);
// usado pelas páginas: só executa se a guarda de acesso liberou a tela
function readyPagina(fn) { ready(() => { if (!bloqueado) fn(); }); }

w.EduSense = {
  CFG, Store, esc, uid, validEmail, agora, initials, lower, parseData, ts, diasAtras, pontosHumor, baixar, csv, mailto, icon, logoHTML, getLocais, gruposTurmas, ensinoMedioAtivo, configEscola, enviarSolicitacao,
  Auth, turmaKeys, nomeTurma, getTurma, setTurma, todosAlunos, resumo, adicionarAlunoTurma, fichaLink,
  getRelatos, saveRelatos, getCheckins, getAvaliacoes, ehDoUsuario, ocorrenciasPorLocal, gerarAlertas, alertasVistos,
  toast, confirmar, ready: readyPagina, sb: w.sb, supabaseOk: () => !!w.sb, alternarTema, temaAtual, atualizarBotoesTema, HUM_RUINS,
  Escolas, Admin, statusAposRelato, ocorrenciaCheckin, Prof: VisaoProfessor, papelEfetivo, AI: EduSenseAI, gerarResumoIA, limiteAlunos: () => Escolas.limite(Escolas.atual())
};
})(window);