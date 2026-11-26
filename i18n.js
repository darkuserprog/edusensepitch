/* =========================================================
   EduSense — i18n.js (Português / English)
   Uso no HTML:
     data-i18n="chave"        -> textContent
     data-i18n-html="chave"   -> innerHTML (textos com links/negrito)
     data-i18n-ph="chave"     -> placeholder
     data-i18n-aria="chave"   -> aria-label
     data-lang-switch         -> renderiza o seletor 🇧🇷 PT | 🇺🇸 EN
   Preferência salva em localStorage: idiomaEduSense
   ========================================================= */
(function (w) {
'use strict';

const D = {
pt: {
  'theme.dark': 'Modo escuro', 'theme.light': 'Modo claro',

  /* ---- navegação / comuns ---- */
  'nav.how': 'Como funciona', 'nav.who': 'Para quem', 'nav.privacy': 'Privacidade', 'nav.plans': 'Planos', 'nav.faq': 'Perguntas',
  'nav.login': 'Entrar', 'nav.signup': 'Criar conta', 'nav.back': '← Voltar ao site',
  'meta.title': 'EduSense — Prevenção inteligente contra bullying nas escolas',
  'meta.desc': 'Check-ins diários, relatos seguros e alertas para a coordenação agir cedo contra bullying, isolamento e sofrimento emocional.',

  /* ---- hero ---- */
  'hero.h1': 'O futuro da educação não pode ter <em>pontos cegos.</em>',
  'hero.lead': 'Enquanto outros sistemas só registram problemas, o EduSense ajuda a escola a prevenir: check-ins diários, relatos seguros e alertas que mostram onde e com quem agir primeiro.',
  'hero.cta1': 'Começar agora', 'hero.cta2': 'Ver como funciona',
  'hero.note': 'Implantação rápida · 100% adequado à LGPD e Privacy by Design',
  'mock.title': '🚨 Alertas da coordenação', 'mock.tag': 'Exemplo ilustrativo',
  'mock.a1t': 'Cantina / Refeitório concentra 4 ocorrências', 'mock.a1d': 'Considere reforçar a supervisão neste local.',
  'mock.a2t': '3 check-ins negativos seguidos', 'mock.a2d': 'Possível isolamento — abra a ficha do aluno.',
  'mock.a3t': 'Novo pedido de conversa', 'mock.a3d': 'Aluno pediu retorno por e-mail.',

  /* ---- como funciona ---- */
  'how.h2': 'Como funciona', 'how.lead': 'Quatro passos simples, do aluno à ação da escola.',
  'how.s1t': 'Check-in diário', 'how.s1d': 'Em menos de um minuto, o aluno diz como está e se sofreu ou viu bullying.',
  'how.s2t': 'Relato seguro', 'how.s2d': 'Canal confidencial, com opção de envio anônimo ou pedido de conversa.',
  'how.s3t': 'Alertas e radar', 'how.s3d': 'A plataforma cruza sinais e destaca alunos, turmas e locais que pedem atenção.',
  'how.s4t': 'Ação preventiva', 'how.s4d': 'A coordenação acompanha cada caso até a resolução, com histórico organizado.',

  /* ---- perfis ---- */
  'who.h2': 'Feito para cada perfil', 'who.lead': 'Cada pessoa vê somente o que precisa.',
  'who.st': '👩‍🎓 Alunos',
  'who.s1': 'Check-in rápido e sem julgamento', 'who.s2': 'Relato anônimo ou identificado', 'who.s3': 'Acompanhamento dos próprios relatos', 'who.s4': 'Canais de apoio sempre à vista (CVV 188)',
  'who.ct': '🧑‍🏫 Coordenação',
  'who.c1': 'Dashboard com índice de segurança', 'who.c2': 'Mapa de calor dos locais críticos', 'who.c3': 'Gestão de turmas e ficha do aluno', 'who.c4': 'Relatos com status e resposta por e-mail',

  /* ---- privacidade (home) ---- */
  'priv.h2': 'Privacidade desde o desenho', 'priv.lead': 'Trabalhamos com dados de estudantes. Por isso, privacidade não é detalhe.',
  'priv.c1t': '🔒 Anonimato real', 'priv.c1d': 'Em relatos anônimos, nem nome nem e-mail são gravados.',
  'priv.c2t': '🛡️ LGPD', 'priv.c2d': 'Coleta mínima, acesso por perfil e consentimento dos responsáveis. <a href="privacidade.html">Leia a política</a>.',

  /* ---- planos ---- */
  'plans.h2': 'Planos por porte de escola', 'plans.lead': 'Valores sob consulta. Peça uma demonstração ou um piloto gratuito.',
  'plans.p1': 'Pequeno porte', 'plans.p1l': 'até 250', 'plans.p1d': 'alunos monitorados. Ideal para escolas de bairro.',
  'plans.p2': 'Médio porte', 'plans.p2l': 'até 600', 'plans.p2d': 'alunos monitorados. Mais de uma unidade ou turno.',
  'plans.p3': 'Grande porte / Redes', 'plans.p3l': 'até 1.200', 'plans.p3d': 'alunos monitorados. Redes e grupos educacionais.',
  'plans.cta': 'Solicitar demonstração', 'plans.mail': 'Prefere e-mail?',

  /* ---- faq ---- */
  'faq.h2': 'Perguntas frequentes',
  'faq.q1': 'O EduSense substitui o psicólogo da escola?', 'faq.a1': 'Não. Ele ajuda a enxergar sinais mais cedo e a organizar o acompanhamento. A avaliação e o cuidado continuam com profissionais.',
  'faq.q2': 'O relato anônimo é realmente anônimo?', 'faq.a2': 'Sim. Quando o aluno escolhe essa opção, nome e e-mail não são salvos com o relato. Em contrapartida, a coordenação não consegue responder a ele.',
  'faq.q3': 'Quem pode criar conta de coordenador?', 'faq.a3': 'Somente quem tiver o código da escola, fornecido pela direção.',
  'faq.q4': 'Onde ficam os dados e como são protegidos?', 'faq.a4': 'O EduSense é projetado segundo os princípios de Privacy by Design e da LGPD (Lei nº 13.709/2018): coleta mínima, acesso restrito por perfil e relatos anônimos sem identificação. Os dados trafegam por conexão segura (HTTPS) e ficam em infraestrutura em nuvem com criptografia em repouso e controle de acesso. Não vendemos nem compartilhamos dados para publicidade, e a escola pode solicitar a exclusão ou a exportação das informações a qualquer momento.',
  'faq.q5': 'E se houver risco imediato?', 'faq.a5': 'Ligue 190. Para apoio emocional, o CVV atende pelo 188, 24 horas, de graça.',

  /* ---- cta final / footer ---- */
  'cta.h2': 'Comece a enxergar o que antes passava despercebido', 'cta.lead': 'Crie sua conta ou peça uma demonstração para a sua escola.',
  'cta.btn': 'Acessar a plataforma', 'cta.btn2': 'Solicitar piloto gratuito',
  'foot.priv': 'Privacidade e Termos', 'foot.login': 'Entrar',

  /* ---- modal de demonstração ---- */
  'demo.title': 'Solicitar demonstração / piloto gratuito',
  'demo.sub': 'Conte um pouco sobre a escola e retornaremos o quanto antes.',
  'demo.name': 'Seu nome', 'demo.school': 'Escola', 'demo.role': 'Cargo', 'demo.role.ph': 'Ex.: Diretor(a), Coordenador(a)',
  'demo.contact': 'WhatsApp ou e-mail', 'demo.contact.ph': '(11) 90000-0000 ou voce@escola.com.br',
  'demo.send': 'Enviar solicitação', 'demo.cancel': 'Cancelar',
  'demo.err': 'Preencha todos os campos.', 'demo.err.contact': 'Informe um e-mail válido ou um WhatsApp com DDD.',
  'demo.ok.t': 'Solicitação recebida!', 'demo.ok.d': 'Obrigado, {nome}. Entraremos em contato com {escola} em breve.',
  'demo.close': 'Fechar', 'demo.sending': 'Enviando...',

  /* ---- login ---- */
  'login.title.in': 'Entrar', 'login.title.up': 'Criar conta',
  'login.sub.in': 'Acesse sua conta EduSense.', 'login.sub.up': 'Cadastre-se com seu e-mail para usar a plataforma.',
  'login.side.h': 'Perceba os sinais antes que virem crise.',
  'login.side.p': 'Check-ins diários, relatos seguros e alertas para a coordenação agir cedo contra bullying, isolamento e sofrimento emocional.',
  'login.side.l1': '🔒 Relatos anônimos de verdade — o nome não é salvo.', 'login.side.l2': '📬 Retorno por e-mail quando o aluno pedir conversa.', 'login.side.l3': '📊 Painel por turma, local e tipo de ocorrência.',
  'login.tab.in': 'Entrar', 'login.tab.up': 'Criar conta', 'login.role.student': 'Sou aluno', 'login.role.coord': 'Sou coordenador',
  'login.name': 'Nome completo', 'login.email': 'E-mail', 'login.class': 'Turma', 'login.class.ph': 'Selecione sua turma',
  'login.code': 'Código da escola', 'login.code.ph': 'Fornecido pela direção',
  'login.pass': 'Senha', 'login.pass.ph': 'Mínimo de 6 caracteres', 'login.pass2': 'Confirmar senha',
  'login.accept': 'Li e aceito a <a href="privacidade.html" target="_blank" rel="noopener">Política de Privacidade</a> (LGPD).',
  'login.forgot': 'Esqueci minha senha',
  'login.forgot.msg': 'A recuperação de senha por e-mail chega com a versão conectada a servidor. Por enquanto, crie uma nova conta ou fale com a coordenação.',
  'login.demo.lbl': 'Acesso rápido para demonstração e testes:', 'login.demo.student': 'Explorar como aluno', 'login.demo.coord': 'Explorar como coordenador',
  'err.nome': 'Informe seu nome completo.', 'err.email': 'Informe um e-mail válido.', 'err.turma': 'Selecione sua turma.',
  'err.codigo': 'Código da escola inválido. Peça o código à direção.', 'err.senhaCurta': 'A senha precisa ter pelo menos 6 caracteres.',
  'err.senhaDif': 'As senhas não conferem.', 'err.aceite': 'Aceite a Política de Privacidade para continuar.',
  'err.existe': 'Já existe uma conta com este e-mail. Use "Entrar".', 'err.vazio': 'Informe e-mail e senha.',
  'err.cred': 'E-mail ou senha incorretos (confira também se escolheu o perfil certo).',

  /* ---- política de privacidade ---- */
  'pp.title': 'Política de Privacidade e Termos de Uso', 'pp.ver': 'Versão 1.0 · atualizada em novembro de 2026',
  'pp.intro': 'O EduSense ajuda escolas a identificar cedo sinais de bullying, isolamento social e sofrimento emocional. Este documento explica, em linguagem simples, quais dados usamos e por quê, conforme a Lei Geral de Proteção de Dados (Lei nº 13.709/2018).',
  'pp.h1': '1. Quais dados coletamos',
  'pp.l1': '<strong>Conta:</strong> nome, e-mail, turma (alunos) e perfil de acesso.',
  'pp.l2': '<strong>Check-ins:</strong> humor, sensação de segurança, ocorrência de bullying (local, tipo) e observações.',
  'pp.l3': '<strong>Relatos:</strong> tipo, local, descrição e, se o aluno quiser, e-mail para retorno.',
  'pp.l4': '<strong>Avaliações de professores:</strong> participação, interação social e mudanças de comportamento.',
  'pp.h2': '2. Relatos anônimos', 'pp.p2': 'Ao marcar “Enviar como anônimo”, o nome e o e-mail <strong>não são gravados</strong> junto ao relato. Por isso a coordenação não consegue responder nem agendar conversa nesses casos.',
  'pp.h3': '3. Para que usamos', 'pp.p3': 'Exclusivamente para proteger os estudantes: gerar alertas, apoiar a coordenação no acompanhamento e produzir indicadores agregados da escola. Não vendemos dados nem os usamos para publicidade.',
  'pp.h4': '4. Quem acessa', 'pp.p4': 'Alunos veem apenas os próprios dados. A coordenação autorizada pela escola vê check-ins, relatos e fichas. O acesso é controlado por perfil.',
  'pp.h5': '5. Crianças e adolescentes', 'pp.p5': 'Como o público é de estudantes menores de idade, o tratamento deve ter o consentimento específico de ao menos um dos pais ou responsáveis legais, que é coletado pela escola (art. 14 da LGPD). A escola é responsável por obter esse consentimento antes de ativar a conta do aluno.',
  'pp.h6': '6. Seus direitos', 'pp.p6': 'Você pode pedir acesso, correção, anonimização ou exclusão dos seus dados e revogar o consentimento a qualquer momento, escrevendo para <a data-contact></a>.',
  'pp.h7': '7. Armazenamento e segurança', 'pp.p7': 'Os dados são tratados com acesso restrito por perfil, comunicação por conexão segura (HTTPS) e, na infraestrutura de nuvem de produção, criptografia em repouso. Coletamos apenas o necessário para a finalidade de proteção dos estudantes.',
  'pp.h8': '8. Importante', 'pp.p8': 'O EduSense é uma ferramenta de apoio e <strong>não substitui</strong> profissionais de saúde mental nem atendimento de emergência. Em situação de risco imediato, ligue <strong>190</strong> (emergência) ou <strong>188</strong> (CVV, apoio emocional 24h, gratuito). Violações de direitos de crianças e adolescentes podem ser denunciadas no <strong>Disque 100</strong>.',
  'pp.h9': '9. Contato', 'pp.p9': 'Dúvidas, pedidos e denúncias: <a data-contact></a>.'
},

en: {
  'theme.dark': 'Dark mode', 'theme.light': 'Light mode',

  'nav.how': 'How it works', 'nav.who': 'Who it’s for', 'nav.privacy': 'Privacy', 'nav.plans': 'Plans', 'nav.faq': 'FAQ',
  'nav.login': 'Log in', 'nav.signup': 'Sign up', 'nav.back': '← Back to site',
  'meta.title': 'EduSense — Smart bullying prevention for schools',
  'meta.desc': 'Daily check-ins, safe reports and alerts so school staff can act early against bullying, isolation and emotional distress.',

  'hero.h1': 'The future of education can’t have <em>blind spots.</em>',
  'hero.lead': 'While other systems only record problems, EduSense helps schools prevent them: daily check-ins, safe reports and alerts that show where and with whom to act first.',
  'hero.cta1': 'Get started', 'hero.cta2': 'See how it works',
  'hero.note': 'Fast onboarding · Built for LGPD compliance and Privacy by Design',
  'mock.title': '🚨 Staff alerts', 'mock.tag': 'Illustrative example',
  'mock.a1t': 'Cafeteria concentrates 4 incidents', 'mock.a1d': 'Consider increasing supervision in this area.',
  'mock.a2t': '3 negative check-ins in a row', 'mock.a2d': 'Possible isolation — open the student profile.',
  'mock.a3t': 'New request to talk', 'mock.a3d': 'A student asked for a reply by e-mail.',

  'how.h2': 'How it works', 'how.lead': 'Four simple steps, from the student to the school’s action.',
  'how.s1t': 'Daily check-in', 'how.s1d': 'In under a minute, students share how they feel and whether they experienced or saw bullying.',
  'how.s2t': 'Safe reporting', 'how.s2d': 'A confidential channel, with anonymous submission or a request to talk.',
  'how.s3t': 'Alerts & radar', 'how.s3d': 'The platform combines signals and highlights students, classes and places that need attention.',
  'how.s4t': 'Preventive action', 'how.s4d': 'Staff follow each case through to resolution, with an organized history.',

  'who.h2': 'Built for every role', 'who.lead': 'Everyone sees only what they need.',
  'who.st': '👩‍🎓 Students',
  'who.s1': 'Quick, judgment-free check-in', 'who.s2': 'Anonymous or identified reports', 'who.s3': 'Follow the progress of their own reports', 'who.s4': 'Support lines always in view (CVV 188, Brazil)',
  'who.ct': '🧑‍🏫 School staff',
  'who.c1': 'Dashboard with a school safety index', 'who.c2': 'Heat map of critical locations', 'who.c3': 'Class management and student profiles', 'who.c4': 'Reports with status and reply by e-mail',

  'priv.h2': 'Privacy by design', 'priv.lead': 'We handle student data, so privacy is never an afterthought.',
  'priv.c1t': '🔒 Real anonymity', 'priv.c1d': 'In anonymous reports, neither name nor e-mail is stored.',
  'priv.c2t': '🛡️ LGPD', 'priv.c2d': 'Minimal data collection, role-based access and guardian consent. <a href="privacidade.html">Read the policy</a>.',

  'plans.h2': 'Plans by school size', 'plans.lead': 'Pricing on request. Ask for a demo or a free pilot.',
  'plans.p1': 'Small school', 'plans.p1l': 'up to 250', 'plans.p1d': 'monitored students. Ideal for neighborhood schools.',
  'plans.p2': 'Medium school', 'plans.p2l': 'up to 600', 'plans.p2d': 'monitored students. Multiple campuses or shifts.',
  'plans.p3': 'Large school / Networks', 'plans.p3l': 'up to 1,200', 'plans.p3d': 'monitored students. School networks and education groups.',
  'plans.cta': 'Request a demo', 'plans.mail': 'Prefer e-mail?',

  'faq.h2': 'Frequently asked questions',
  'faq.q1': 'Does EduSense replace the school psychologist?', 'faq.a1': 'No. It helps schools spot signs earlier and organize follow-up. Assessment and care remain with professionals.',
  'faq.q2': 'Is an anonymous report really anonymous?', 'faq.a2': 'Yes. When a student picks this option, name and e-mail are not saved with the report. In exchange, staff cannot reply to them.',
  'faq.q3': 'Who can create a coordinator account?', 'faq.a3': 'Only people with the school code, provided by the school administration.',
  'faq.q4': 'Where is the data stored and how is it protected?', 'faq.a4': 'EduSense is designed around Privacy by Design and Brazil’s data protection law (LGPD, Law No. 13,709/2018): minimal data collection, role-based access and anonymous reports with no identification. Data travels over secure connections (HTTPS) and is kept in cloud infrastructure with encryption at rest and access control. We never sell or share data for advertising, and a school can request deletion or export of its information at any time.',
  'faq.q5': 'What if there is immediate danger?', 'faq.a5': 'Call 190 (Brazil emergency line). For emotional support, CVV answers at 188, 24/7, free of charge.',

  'cta.h2': 'Start seeing what used to go unnoticed', 'cta.lead': 'Create your account or request a demo for your school.',
  'cta.btn': 'Open the platform', 'cta.btn2': 'Request a free pilot',
  'foot.priv': 'Privacy & Terms', 'foot.login': 'Log in',

  'demo.title': 'Request a demo / free pilot',
  'demo.sub': 'Tell us a bit about your school and we’ll get back to you shortly.',
  'demo.name': 'Your name', 'demo.school': 'School', 'demo.role': 'Role', 'demo.role.ph': 'e.g. Principal, Coordinator',
  'demo.contact': 'WhatsApp or e-mail', 'demo.contact.ph': '+55 11 90000-0000 or you@school.com',
  'demo.send': 'Send request', 'demo.cancel': 'Cancel',
  'demo.err': 'Please fill in all fields.', 'demo.err.contact': 'Enter a valid e-mail or a WhatsApp number with area code.',
  'demo.ok.t': 'Request received!', 'demo.ok.d': 'Thank you, {nome}. We will contact {escola} shortly.',
  'demo.close': 'Close', 'demo.sending': 'Sending...',

  'login.title.in': 'Log in', 'login.title.up': 'Create account',
  'login.sub.in': 'Access your EduSense account.', 'login.sub.up': 'Sign up with your e-mail to use the platform.',
  'login.side.h': 'Notice the signs before they become a crisis.',
  'login.side.p': 'Daily check-ins, safe reports and alerts so school staff can act early against bullying, isolation and emotional distress.',
  'login.side.l1': '🔒 Truly anonymous reports — your name is never saved.', 'login.side.l2': '📬 E-mail follow-up when a student asks to talk.', 'login.side.l3': '📊 Dashboards by class, location and type of incident.',
  'login.tab.in': 'Log in', 'login.tab.up': 'Sign up', 'login.role.student': 'I’m a student', 'login.role.coord': 'I’m a coordinator',
  'login.name': 'Full name', 'login.email': 'E-mail', 'login.class': 'Class', 'login.class.ph': 'Select your class',
  'login.code': 'School code', 'login.code.ph': 'Provided by the school administration',
  'login.pass': 'Password', 'login.pass.ph': 'At least 6 characters', 'login.pass2': 'Confirm password',
  'login.accept': 'I have read and accept the <a href="privacidade.html" target="_blank" rel="noopener">Privacy Policy</a> (LGPD).',
  'login.forgot': 'Forgot my password',
  'login.forgot.msg': 'E-mail password recovery arrives with the server-connected version. For now, create a new account or contact your school staff.',
  'login.demo.lbl': 'Quick access for demo and testing:', 'login.demo.student': 'Explore as student', 'login.demo.coord': 'Explore as coordinator',
  'err.nome': 'Enter your full name.', 'err.email': 'Enter a valid e-mail.', 'err.turma': 'Select your class.',
  'err.codigo': 'Invalid school code. Ask your school administration.', 'err.senhaCurta': 'Password must be at least 6 characters.',
  'err.senhaDif': 'Passwords do not match.', 'err.aceite': 'Accept the Privacy Policy to continue.',
  'err.existe': 'An account with this e-mail already exists. Use "Log in".', 'err.vazio': 'Enter e-mail and password.',
  'err.cred': 'Incorrect e-mail or password (also check that you picked the right role).',

  'pp.title': 'Privacy Policy & Terms of Use', 'pp.ver': 'Version 1.0 · updated November 2026',
  'pp.intro': 'EduSense helps schools identify early signs of bullying, social isolation and emotional distress. This document explains in plain language which data we use and why, in line with Brazil’s General Data Protection Law (LGPD, Law No. 13,709/2018).',
  'pp.h1': '1. What data we collect',
  'pp.l1': '<strong>Account:</strong> name, e-mail, class (students) and access role.',
  'pp.l2': '<strong>Check-ins:</strong> mood, sense of safety, bullying occurrence (place, type) and notes.',
  'pp.l3': '<strong>Reports:</strong> type, place, description and, if the student wishes, an e-mail for follow-up.',
  'pp.l4': '<strong>Teacher assessments:</strong> participation, social interaction and behavior changes.',
  'pp.h2': '2. Anonymous reports', 'pp.p2': 'When “Send anonymously” is selected, name and e-mail are <strong>not stored</strong> with the report. That is why staff cannot reply or schedule a conversation in these cases.',
  'pp.h3': '3. What we use it for', 'pp.p3': 'Exclusively to protect students: generating alerts, supporting staff follow-up and producing aggregated school indicators. We do not sell data or use it for advertising.',
  'pp.h4': '4. Who has access', 'pp.p4': 'Students see only their own data. Staff authorized by the school see check-ins, reports and profiles. Access is controlled by role.',
  'pp.h5': '5. Children and teenagers', 'pp.p5': 'Because our users are students under 18, processing requires the specific consent of at least one parent or legal guardian, collected by the school (art. 14 of the LGPD). The school is responsible for obtaining this consent before activating a student account.',
  'pp.h6': '6. Your rights', 'pp.p6': 'You may request access, correction, anonymization or deletion of your data and withdraw consent at any time by writing to <a data-contact></a>.',
  'pp.h7': '7. Storage and security', 'pp.p7': 'Data is handled with role-based restricted access, secure connections (HTTPS) and, in the production cloud infrastructure, encryption at rest. We collect only what is necessary for the purpose of protecting students.',
  'pp.h8': '8. Important', 'pp.p8': 'EduSense is a support tool and <strong>does not replace</strong> mental health professionals or emergency services. In case of immediate danger, call <strong>190</strong> (emergency, Brazil) or <strong>188</strong> (CVV, free 24/7 emotional support). Violations of children’s and teenagers’ rights can be reported to <strong>Disque 100</strong>.',
  'pp.h9': '9. Contact', 'pp.p9': 'Questions, requests and complaints: <a data-contact></a>.'
}
};

const KEY = 'idiomaEduSense';
let lang = 'pt';
try { const s = localStorage.getItem(KEY); lang = s === 'en' ? 'en' : (s === 'pt' ? 'pt' : ((navigator.language || '').toLowerCase().startsWith('pt') ? 'pt' : 'en')); } catch (e) {}

function t(k, d) { return (D[lang] && D[lang][k] != null) ? D[lang][k] : (D.pt[k] != null ? D.pt[k] : (d != null ? d : k)); }

function aplicar() {
  document.documentElement.lang = lang === 'en' ? 'en' : 'pt-BR';
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll('[data-i18n-html]').forEach(el => { el.innerHTML = t(el.dataset.i18nHtml); });
  document.querySelectorAll('[data-i18n-ph]').forEach(el => { el.placeholder = t(el.dataset.i18nPh); });
  document.querySelectorAll('[data-i18n-aria]').forEach(el => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
  const titulo = document.documentElement.dataset.titleKey || document.body.dataset.titleKey;
  if (titulo) document.title = t(titulo);
  const md = document.querySelector('meta[name="description"]'); if (md && document.body.dataset.descKey) md.content = t(document.body.dataset.descKey);
  document.querySelectorAll('[data-lang-switch]').forEach(box => {
    box.innerHTML = '<div class="lang-switch" role="group" aria-label="Language"><button type="button" data-l="pt" class="' + (lang === 'pt' ? 'on' : '') + '" aria-pressed="' + (lang === 'pt') + '">🇧🇷 PT</button><button type="button" data-l="en" class="' + (lang === 'en' ? 'on' : '') + '" aria-pressed="' + (lang === 'en') + '">🇺🇸 EN</button></div>';
  });
  if (w.EduSense) {   // reaplica textos gerados pelo app.js (ex.: botão de tema) e o e-mail de contato
    w.EduSense.atualizarBotoesTema();
    document.querySelectorAll('[data-contact]').forEach(a => { a.href = 'mailto:' + w.EduSense.CFG.emailContato; if (!a.dataset.keep) a.textContent = w.EduSense.CFG.emailContato; });
  }
}

function definir(novo) {
  if (novo !== 'pt' && novo !== 'en') return;
  lang = novo;
  try { localStorage.setItem(KEY, lang); } catch (e) {}
  aplicar();
  document.dispatchEvent(new CustomEvent('idioma', { detail: lang }));
}

document.addEventListener('click', e => {
  const b = e.target.closest('.lang-switch [data-l]');
  if (b) definir(b.dataset.l);
});

function iniciar() { aplicar(); }
if (document.readyState !== 'loading') iniciar(); else document.addEventListener('DOMContentLoaded', iniciar);
// roda também depois do boot do app.js (que preenche [data-contact] e o botão de tema)
document.addEventListener('DOMContentLoaded', () => setTimeout(aplicar, 0));

w.I18n = { t, set: definir, get: () => lang, apply: aplicar, dict: D };
})(window);
