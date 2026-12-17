# EduSense — o que falta ligar a um backend real (Fase 2)

**Situação hoje:** o front-end está completo e funciona, mas **todos os dados ficam no `localStorage`**, isto é, dentro de cada navegador. Isso é ótimo para testar o fluxo e para demonstrações, mas **não serve para escolas reais**: um check-in feito no celular do aluno não chega ao computador da coordenação, e os códigos de escola só valem no navegador onde foram gerados.

Procure por **`SUPABASE:`** no `app.js` para achar cada ponto de troca.

## O que precisa de backend (em ordem de prioridade)

| # | O que | Hoje | O que fazer na Fase 2 | Onde no código |
|---|---|---|---|---|
| 1 | **Autenticação** | Cadastro/login no navegador (hash no `localStorage`) | Supabase Auth (e-mail + senha, recuperação de senha por e-mail, MFA para coordenação) e tabela `profiles` | `Auth.register`, `Auth.login`, `Auth.start` |
| 2 | **Persistência multi-escola** | Chaves `t:<escolaId>:…` no navegador | Tabelas `schools`, `profiles`, `students`, `checkins`, `reports`, `assessments`, `leads`, todas com `school_id` | `Store`, `Escolas` |
| 3 | **Permissões** | Só o front-end "esconde" telas (`guard()` + `PAPEIS`) | **Row Level Security** com `profiles.role` ∈ (`aluno`, `professor`, `coordenador`): aluno vê só o que é dele; **coordenação** lê `checkins`, `relatos_anonimos`/relatos e fichas da própria escola; **professor NÃO recebe SELECT** nessas tabelas, só em `assessments` (avaliações) e em VIEWs/RPCs agregadas (ex.: `vw_clima_professor`, equivalente a `EduSense.Prof`); administrador separado | `guard()`, `Store`, `VisaoProfessor` |
| 4 | **Licenças e pagamento** | Painel "Ativar nova escola" com senha no código | Função no servidor (service role) que gera `COORD-####`/`PROF-####`/`EDU-####`; ativação automática pelo webhook do pagamento; **remover a senha mestra do front-end** | `Admin`, `Escolas.criar` |
| 5 | **Consentimento dos responsáveis (LGPD, art. 14)** | Só aceite da política pelo próprio aluno | Fluxo de consentimento de pai/mãe/responsável antes de ativar a conta do aluno, com registro de data, versão da política e possibilidade de revogar | cadastro do aluno (`login.html`), `profiles` |
| 6 | **Anonimato real** | Relato anônimo não grava nome/e-mail no navegador | No servidor, `reports` anônimos **sem `user_id` e sem IP/log de identificação**; limite de envios por dispositivo/escola contra spam | `relato.html`, `reports` |
| 7 | **Privacidade e retenção** | Texto da política | Prazo de retenção, exportação/exclusão a pedido, encarregado (DPO), RIPD, contrato escola↔EduSense (operador/controlador); **revisão jurídica** dos termos | `privacidade.html` |
| 8 | **E-mails** | Links `mailto:` | Envio por função no servidor (ex.: Resend) para alertas e respostas de relatos | `relatos.html`, configurações |
| 9 | **IA (Edu)** | Regras locais, sem API | Edge Function chamando o LLM, **sem chave no front-end**, enviando só dados agregados (sem nomes), com limites e revisão dos guardrails por profissional de psicologia | `EduSenseAI.chamarLLM` |
| 10 | **Pedidos de demonstração** | FormSubmit para `contatoedusense@gmail.com` (ativar no 1º envio) | Tabela `leads` + aviso por e-mail | `enviarSolicitacao` |
| 11 | **Segurança e operação** | — | HTTPS, CSP, backups, registro de auditoria (quem viu cada relato), monitoramento de erros | infraestrutura |

**Ordem sugerida:** (1) projeto Supabase + Auth + tabelas + RLS → (2) trocar o `Store` → (3) licenças/pagamento → (4) consentimento dos responsáveis → (5) e-mails → (6) IA → (7) revisão jurídica e piloto com uma escola.

## Mapa de páginas (nomes, títulos e menu)

Cada arquivo tem um nome único; `data-nav` indica qual item do menu fica ativo. Se aparecerem cópias como `relatos_2.html` ou `turma_2.html`, são duplicatas de download: apague e use só os nomes abaixo.

| Arquivo | Perfil | `data-nav` | Título |
|---|---|---|---|
| `alertas.html` | coordenação | `alertas` | Alertas |
| `aluno-checkin.html` | aluno | `aluno-checkin` | Check-in diário |
| `aluno-configuracoes.html` | aluno | `aluno-configuracoes` | Configurações |
| `aluno-dashboard.html` | aluno | `aluno-dashboard` | Meu painel |
| `aluno.html` | coordenação | `turmas` | Ficha do aluno |
| `configuracoes.html` | coordenação | `configuracoes` | Configurações |
| `escola-dashboard.html` | coordenação | `escola-dashboard` | Dashboard |
| `index.html` | público | `—` | EduSense — Prevenção inteligente de agressões e exclusão nas escolas |
| `login.html` | público | `—` | Entrar |
| `privacidade.html` | público | `—` | Privacidade e Termos |
| `professor-avaliacao.html` | coordenação **e** professor (`data-role="equipe"`) | `relatorios` (coord) / `professor-avaliacao` (prof, via `data-nav-prof`) | Avaliação do aluno |
| `professor-dashboard.html` | professor | `professor-dashboard` | Painel da sala |
| `professor-turmas.html` | professor | `professor-turmas` | Turmas e alunos |
| `radar.html` | coordenação | `radar` | Radar |
| `relato.html` | aluno | `relato` | Fazer um relato |
| `relatorios.html` | coordenação | `relatorios` | Relatórios |
| `relatos.html` | coordenação | `relatos` | Relatos |
| `turma.html` | redirecionamento | `—` | Turma |
| `turmas.html` | coordenação | `turmas` | Turmas |
| `vincular-escola.html` | aluno (vínculo) | `—` | Vincular à minha escola |

Observações: `turma.html` apenas redireciona para `turmas.html?turma=…`; `aluno.html` e `professor-avaliacao.html` mantêm "Turmas" e "Relatórios" ativos de propósito (são telas filhas).

## Perfis e o que cada um enxerga

| | Aluno | Professor | Coordenação |
|---|---|---|---|
| Código de cadastro | `EDU-####` | `PROF-####` | `COORD-####` |
| Check-ins / relatos individuais | só os próprios | **não** | todos da escola |
| Pedidos de conversa, e-mails, nível de atenção (🟢🟡🔴) | — | **não** | sim |
| Ocorrências por local/categoria | — | só contagens agregadas | detalhadas |
| Clima das turmas (humor médio) | — | sim, com mínimo de 3 alunos por turma | sim |
| Avaliações de professores | — | ver e registrar | ver e registrar |
| Gestão de turmas, relatórios, configurações, códigos | — | **não** | sim |

**Atenção:** no protótipo, isso é só interface (os dados continuam no `localStorage` do navegador). A garantia real vem do RLS da Fase 2 (item 3).

## Ocorrências: categorias (sem rótulo genérico)

`CFG.tiposRelato`: Agressão física, Agressão verbal, Ameaças e intimidação, Apelidos ofensivos, Humilhação pública, Exclusão social, Ofensas ou perseguição online, Discriminação, Outro.
`CFG.tiposGraves` (elevam o aluno a 🔴 e o alerta a prioridade alta): Agressão física, Ameaças e intimidação, Ofensas ou perseguição online, Discriminação.
Se as tabelas do Supabase tiverem `CHECK`/enum na coluna `tipo`, inclua os novos valores (ou troque por `text`).
