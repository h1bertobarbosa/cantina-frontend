# AGENTS.md — Diretrizes para Agentes de IA e Desenvolvedores

## 1. Visão Geral

* **Linguagem:** JavaScript (ES2021+), sem TypeScript.
* **Runtime:** SPA client-side, Vue CLI 5 (`@vue/cli-service`) + webpack.
* **Frameworks principais:** Vue 3 (Composition API), Vue Router 5, Vuex 4, PrimeVue 4 (`@primeuix/themes` preset Aura) + PrimeIcons.
* **Persistência:** nenhuma local — toda a persistência é remota via API REST consumida por `fetch` (`src/services/apiService.js`). O token de acesso fica só em memória (`src/services/session.js`); a sessão é renovada por um cookie `HttpOnly`.
* **Testes:** Vitest + jsdom, em `tests/unit/` (ver seção 8).
* **Skills:** guias de boas práticas de Vue em `.agents/skills/` — veja na seção 12 qual ler antes de cada tarefa.
* **Arquitetura:** monólito frontend simples, "page component" por feature — não segue Clean Architecture/MVC formal. Cada tela em `src/components/*Page.vue` (ou equivalente) contém template, estado, chamadas de API e estilos no mesmo arquivo (Single-File Component). Não há camada de "service"/"repository" por entidade — todas as páginas chamam `apiService` diretamente com endpoints REST hardcoded inline.
* Regras de negócio (validação de formulário, cálculo de totais, formatação, mapeamento de status/severidade) vivem dentro do `<script setup>` de cada componente de página. Não há camada de domínio separada.

## 2. Mapa do Repositório

| Caminho | Responsabilidade |
| --- | --- |
| `src/main.js` | Bootstrap da aplicação: registra Vuex, Router, PrimeVue (tema Aura), ToastService, VueTheMask, diretiva `v-maska` e CSS global. |
| `src/App.vue` | Shell raiz: `GlobalLoading`, `Toast` global e `RouterView`. |
| `src/router/index.js` | Definição de rotas, guard de autenticação (`requiresAuth`, via `hasActiveSession`), posição da rolagem e recarga da página quando o arquivo de uma tela não existe mais (aba aberta durante um deploy). |
| `src/store/index.js` | Vuex — hoje só controla um contador global de loading (`isLoading`). |
| `src/services/apiService.js` | Wrapper único de `fetch` (get/post/put/patch/delete) que injeta header de auth e dispara loading global. Ponto central de acesso à API. |
| `src/helper/api.js` | Exporta `baseUrl` a partir de `process.env.VUE_APP_BACKEND_BASE_URL`. |
| `src/helper/authHeader.js` | Monta header `Authorization: Bearer <token>` a partir de `src/services/session.js`. |
| `src/services/session.js` | Sessão: token de acesso em memória, `getSessionUser`, renovação (`refreshSession`, compartilhada entre requisições simultâneas) e saída (`closeSession`). |
| `src/layouts/DashboardLayout.vue` | Layout autenticado: sidebar, drawer mobile, toolbar, navegação e logout. Envolve todas as rotas `/dashboard/*`. |
| `vue.config.js` | Configuração do build. Define `VUE_APP_VERSION`, exibida no rodapé: a tag no deploy (informada por `deploy.yml` e `docker/Dockerfile`) ou `dev@<commit>` fora dele. |
| `src/components/*Page.vue`, `SignIn.vue`, `SignUp.vue`, `ChargeHistory.vue`, `DashBoard.vue` | Uma "página" por feature de negócio (Clientes, Produtos, Vendas, Faturas, Usuários, Dashboard, Login/Cadastro, Histórico). Cada uma é autocontida (fetch, validação, CRUD, layout). |
| `src/components/billings/` | Diálogos de `Billings.vue`. Cada um usa `v-model:visible`, recebe os dados por props e cuida do próprio carregamento, formulário e erros. Os que gravam emitem um evento (ex.: `paid`, `deleted`, `created`) para a página recarregar a lista. `BillingManagementDialog` é dono do extrato e usa `BillingEntryForm` (crédito, débito e venda) e `BillingReversalDialog`; depois de cada lançamento ou estorno ele recarrega o extrato e, se falhar, bloqueia novos lançamentos. `OverpaymentConfirm` pede confirmação quando um pagamento ou crédito passa do saldo. |
| `src/components/NotFoundPage.vue` | Página não encontrada, para qualquer endereço sem rota. |
| `src/components/GlobalLoading.vue` | Overlay de loading ligado ao contador do Vuex. |
| `src/composables/usePaginatedList.js` | Listagem paginada da API: busca com debounce, ordenação, paginação, filtros extras, erros e descarte de respostas antigas. Usado por todas as telas com listagem paginada. |
| `src/directives/maska.js` | Diretiva customizada `v-maska` para máscara de telefone (não é o pacote `vue-the-mask`, embora `vue-the-mask` também esteja registrado globalmente em `main.js`). |
| `src/utils/formatDate.js` | `formatDate` (dd/mm/yyyy), `formatDateHour` (dd/mm/yyyy HH:mm, locale pt-BR) e `formatDateTimeLabel` (data e hora com texto alternativo para valor vazio ou inválido). |
| `src/utils/currency.js` | `currency`: valor em reais, com `R$ 0,00` para valor vazio ou inválido. |
| `src/utils/openPage.js` | `openPage(url)`: carrega a página do zero, fora do router. |
| `src/utils/userRoles.js` | Papéis de usuário: rótulos, opções do formulário, `canManageUsers` e `canViewAudit`. Só controla o que aparece na tela; a permissão é do backend. |
| `src/utils/inviteLink.js` | Link de convite do cadastro: monta (`buildInviteLink`) e lê (`readInviteToken`) o código, que vai depois do `#` para não chegar aos logs. Os convites são gerados em `InvitesPage.vue`, só pelo auditor. |
| `src/utils/getInitials.js` | `getInitials(value, fallback)`: iniciais do avatar das listas. |
| `src/utils/normalizeMessages.js` | `normalizeMessages(error, fallback)`: transforma um erro ou o corpo da resposta em lista de mensagens. |
| `src/utils/currencyInput.js` | `handleCurrencyDecimalKey`: aceita ponto como vírgula decimal nos `InputNumber` de moeda. |
| `src/utils/billingDisplay.js` | Exibição de faturas (valor com sinal, excedente do saldo, status, método de pagamento e suas opções), usada por `Billings.vue` e seus diálogos. |
| `src/assets/dashboard-theme.css` | Fonte única de verdade para variáveis visuais globais (`--app-*`) e overrides de componentes PrimeVue. |
| `src/theme/preset.js` | Tema do PrimeVue: Aura com o azul do sistema e os raios de `dashboard-theme.css`. O CSS do PrimeVue fica em uma camada (`cssLayer`), então o CSS do projeto sempre vence. |
| `LAYOUT_RULES.md` | Regras de UI/UX obrigatórias para qualquer tela nova ou refatorada — leia antes de mexer em layout. |
| `docker/` | `Dockerfile` + `nginx.conf` para build de produção servido via Nginx. `GET /healthcheck` responde o status e a tag publicada, sem login. O build copia só os arquivos listados no `Dockerfile`: arquivo novo necessário ao build precisa entrar ali. |

## 3. Fluxo Arquitetural

Fluxo típico de uma tela de CRUD (ex.: `src/components/ClientsPage.vue`):

`Componente de página (`<script setup>`) → apiService.<verbo>(endpoint, payload) → fetch (com authHeader + baseUrl) → backend REST → response.json() tratado no próprio componente`

Não há camada intermediária de serviço por domínio (ex.: não existe `clientsService.js`); `apiService` é genérico (verbos HTTP) e cada página monta a URL/endpoint e trata a resposta localmente.

Regras de dependência observadas:
* Componentes de página importam de `services/`, `helper/`, `utils/`, `directives/` — nunca o inverso.
* `apiService.js` depende de `helper/authHeader.js`, `helper/api.js` e `store/index.js` (para o loading global). Não deve haver chamadas `fetch` diretas fora de `apiService` (ver seção 6).
* O router (`router/index.js`) é a única fonte de verdade sobre quais rotas exigem autenticação (`meta.requiresAuth`); a checagem usa `hasActiveSession`, que renova a sessão quando o token falta ou expirou.
* Não existe um módulo Vuex de autenticação — o estado de sessão vive em `src/services/session.js`; use `getSessionUser()` nas telas.

## 4. Convenções de Código

### Nomenclatura

* Componentes de página: `PascalCase` + sufixo `Page` quando fizer sentido (`ClientsPage.vue`, `SalesPage.vue`, `Billings.vue`, `UsersPage.vue` — o sufixo não é 100% uniforme, mas é o padrão dominante nas telas mais recentes).
* Variáveis reativas: `camelCase` (`loading`, `saving`, `deleting`, `showXDialog`, `currentX`, `xToDelete`, `xFormErrors`). Este padrão de nomes de estado (`show*Dialog`, `*ErrorMessages`, `formErrors`) se repete em todas as páginas de CRUD e deve ser seguido em telas novas.
* Payloads de API usam `camelCase` no client (`clientId`, `paymentMethod`, `purchasedAt`), refletindo o contrato JSON do backend.
* Parâmetros de query usam `page`, `perPage`, `search`, e ora `sortBy`/`orderBy` + `orderDir` — **inconsistente entre páginas** (ver seção 6).

### Organização de arquivos

* Single-File Components: `<template>` → `<script setup>` → `<style scoped>`, nesta ordem, em todas as páginas modernas.
* Todo CSS de página é `scoped` e usa exclusivamente as variáveis globais de `src/assets/dashboard-theme.css` (`--app-text`, `--app-text-muted`, `--app-border`, `--app-primary-soft`, `--app-primary-dark`, `--app-shadow`, `--app-card-radius`). Não hardcode cores/raios que já têm variável equivalente.
* Cada página de listagem segue a mesma estrutura de blocos: `page-header` (eyebrow + título + subtítulo + ação primária) → `Message` de erro geral → `Card` com toolbar + busca → `DataTable` com paginação (`Paginator`) → `Dialog`s de criar/editar, detalhes e exclusão. Siga esta estrutura ao criar uma tela nova (também exigido por `LAYOUT_RULES.md`).

### Textos da interface

* Escreva em português, com acentos. Exceção: endereços de exemplo, como `usuario@email.com`.

### Imports e dependências

* Import relativo (`../services/apiService`, `../utils/formatDate`) é o padrão dominante em quase todas as páginas.
* `UsersPage.vue` usa o alias `@/` (`@/services/apiService`, `@/utils/formatDate`) configurado em `jsconfig.json`/`vue.config.js` — é o único arquivo que faz isso. **Inconsistência isolada**, não um padrão a replicar nem a "corrigir" preventivamente; ao tocar em `UsersPage.vue` prefira manter consistência com o restante do arquivo, e ao criar telas novas prefira import relativo (padrão dominante).
* Componentes PrimeVue são sempre importados individualmente (`import Button from 'primevue/button'`), nunca registrados globalmente em `main.js` (exceto `Toast`, via `ToastService`, e `PrimeVue` core). Siga esse padrão — não adicione registros globais de componentes PrimeVue.

### Versão e documentação do PrimeVue

* Mantenha `primevue` na 4.x, `@primeuix/themes` na 2.x e `primeicons` na 7.x. As versões principais seguintes exigem chave de licença: não use `@latest` nesses pacotes.
* Consulte a documentação da versão 4, abrindo só a página necessária em Markdown: `https://v4.primevue.org/<página>.md` (ex.: `select.md`, `styled.md`). O índice fica em `https://v4.primevue.org/llms/llms.txt`.
* Não use `primevue.dev` nem `primevue.org` como referência: descrevem a versão 5.

### Validação

* Validação de formulário é sempre manual e local ao componente: função `validateForm`/`validateXForm` que popta um objeto `reactive` de erros (`formErrors`) e retorna um `boolean`. Não há biblioteca de validação (ex. vee-validate/yup) no projeto — não introduza uma sem necessidade clara, pois quebraria o padrão dominante.
* Mensagens de erro de campo aparecem como `<small class="field-error">` abaixo do input, condicionadas a `Boolean(formErrors.campo)` e à prop `:invalid` do componente PrimeVue.

### Erros

* Toda chamada de API segue o padrão: `try { const response = await apiService.x(...); const data = await response.json(); if (!response.ok) throw data.message || 'mensagem padrão'; ... } catch (error) { console.error('Contexto:', error); errosArray.value = normalizeMessages(error, fallback); } finally { loadingFlag.value = false; }`.
* As mensagens passam por `normalizeMessages(errorOrData, fallback)`, de `src/utils/normalizeMessages.js`. Não recrie essa função na página.
* Erros são exibidos em `<Message severity="error">` com lista (`<ul><li>`), tanto no nível da página (erros gerais) quanto dentro de cada `Dialog` (erros específicos do formulário/ação).
* Não há error handler global (`app.config.errorHandler`), nem interceptor central de resposta HTTP além do que cada página implementa manualmente.

### Logging

* `console.error('Contexto descritivo:', error)` é o único mecanismo de logging, chamado em todo `catch`. Não há serviço de logging/observabilidade (Sentry, etc.) integrado.

### Persistência

* Nada é persistido pelo JavaScript. Não guarde tokens em `localStorage` ou `sessionStorage`: ficariam expostos em caso de XSS.

### Assincronismo

* Todas as chamadas de rede usam `async/await` com `fetch` nativo via `apiService`; não há uso de `axios` ou bibliotecas HTTP externas (apesar de o README mencionar "Fetch API", o que está alinhado).
* Loading por página usa `ref` local (`loading`, `saving`, `deleting`) para controlar spinners/botões; o Vuex `isLoading` (global) é disparado automaticamente pelo próprio `apiService` a cada requisição e alimenta o overlay de `GlobalLoading.vue` — não redispare `startLoading`/`stopLoading` manualmente nas páginas.
* Debounce de busca: `setTimeout`/`clearTimeout` manual em `watch(searchQuery, ...)` com 400ms, repetido em todas as páginas com busca — siga o mesmo padrão em vez de introduzir uma lib de debounce.

## 5. Padrões que DEVEM ser seguidos

* [ ] Toda nova tela de listagem/CRUD deve seguir a estrutura de blocos descrita na seção 4 (header → Message de erro → Card com DataTable + Paginator → Dialogs). Referência: `src/components/ClientsPage.vue`, `src/components/Products.vue`.
* [ ] Use `<script setup>` (Composition API) para páginas novas — é o padrão dominante e mais recente (`ClientsPage.vue`, `Products.vue`, `SalesPage.vue`, `Billings.vue`, `UsersPage.vue`, `ChargeHistory.vue`, `DashBoard.vue`). Não use Options API em código novo (ver seção 6).
* [ ] Toda chamada de API deve passar por `src/services/apiService.js`, nunca `fetch` direto no componente. Referência: `src/services/apiService.js`.
* [ ] Toda cor, raio de borda, sombra ou fonte que já tenha uma variável `--app-*` equivalente deve usar a variável, não um valor hardcoded. Referência: `src/assets/dashboard-theme.css`, `LAYOUT_RULES.md`.
* [ ] Siga `LAYOUT_RULES.md` para qualquer alteração visual — ele já documenta a maioria das regras de UI atuais e tem prioridade quando houver dúvida de estilo.
* [ ] Erros de API devem ser normalizados com `normalizeMessages`, de `src/utils/normalizeMessages.js`, e exibidos via `<Message severity="error">`, nunca `alert()`/erro silencioso. Referência: `src/components/billings/BillingPayDialog.vue`.
* [ ] Componentes PrimeVue devem ser importados individualmente por arquivo (`import X from 'primevue/x'`), nunca registrados globalmente fora de `main.js`.
* [ ] Rotas autenticadas devem ficar sob `/dashboard` (filhas de `DashboardLayout.vue`) com `meta: { requiresAuth: true }` herdado do pai. Referência: `src/router/index.js`.
* [ ] Ao adicionar item de navegação, atualize `navigationItems` **e** `pageContextMap` em `src/layouts/DashboardLayout.vue` juntos — eles são mantidos manualmente em paralelo e não há teste que garanta consistência entre os dois.

## 6. Anti-padrões que NÃO devem ser replicados

### Options API residual em telas de autenticação

**Encontrado em:** `src/components/SignIn.vue`, `src/components/SignUp.vue`

**Problema:** Usam `export default { data(), methods: {...} }` (Options API) com registro manual de componentes, enquanto todas as páginas de CRUD já migraram para `<script setup>` (Composition API). É um padrão mais antigo coexistindo com o moderno.

**Faça em vez disso:** Ao tocar nessas telas de forma não-trivial, prefira migrar para `<script setup>` seguindo o mesmo estilo das páginas de CRUD. Não é necessário migrar apenas para "limpar" — só ao fazer uma alteração funcional relevante nesses arquivos.

**Referência do padrão preferido:** `src/components/ClientsPage.vue`, `src/components/Products.vue`.

### Bibliotecas de UI substituídas (Vuetify/Bootstrap/FontAwesome)

**Problema:** O projeto migrou para PrimeVue/PrimeIcons (ver `LAYOUT_RULES.md`) e os restos das bibliotecas antigas já foram removidos.

**Faça em vez disso:** Não as reintroduza. Para responsividade, use media queries no CSS. Para ícones, use `pi pi-*` (PrimeIcons). Para paginação, seleção, moeda e data, use `Paginator`, `Select`, `InputNumber` com `mode="currency"` e `<InputText type="date">`.

**Referência do padrão preferido:** `src/layouts/DashboardLayout.vue`, `src/components/Products.vue`.

### Funções auxiliares copiadas por arquivo

**Problema:** `normalizeMessages`, `currency`, `getInitials` e a data com hora já foram copiadas em quase todas as páginas, com pequenas diferenças entre as cópias.

**Faça em vez disso:** importe de `src/utils/`. Se uma página precisar de um comportamento próprio, dê outro nome à função local.

**Referência do padrão preferido:** `src/components/ClientsPage.vue`.

### Query params de paginação/ordenação inconsistentes entre endpoints

**Encontrado em:** `ClientsPage.vue` (`sortBy`), `Products.vue`/`SalesPage.vue`/`Billings.vue`/`UsersPage.vue` (`orderBy`), `ChargeHistory.vue` (`sortBy`) — todos usam `orderDir` para a direção.

**Problema:** O nome do parâmetro de campo de ordenação (`sortBy` vs `orderBy`) não é uniforme entre chamadas de API, refletindo (provavelmente) inconsistências reais no backend.

**Faça em vez disso:** Ao integrar um endpoint novo, confirme com o contrato real do backend qual nome de parâmetro ele espera — não assuma `orderBy` por ser mais frequente. Não "corrija" endpoints existentes sem validar contra o backend, pois eles já funcionam com o nome atual.

## 7. Como Implementar uma Nova Funcionalidade

Fluxo de referência: uma nova tela de CRUD administrativo (padrão de `ClientsPage.vue`/`Products.vue`).

1. Crie `src/components/<Feature>Page.vue` (ou `<Feature>.vue`, seguindo o nome já usado por telas irmãs).
2. Estruture o `<template>` com: `page-header` (eyebrow + título + subtítulo + botão de ação primária), `Message` de erro geral condicional, `Card` contendo toolbar de busca + `DataTable` (com `#empty`, colunas, coluna de ações com botões `text rounded` por ícone) + `Paginator` condicional a `total > 0`.
3. Adicione `Dialog`s conforme a necessidade: formulário de criar/editar, detalhes (somente leitura), confirmação de exclusão — todos com `Message` de erro local e `dialog-actions` alinhado à direita.
4. No `<script setup>`, importe apenas os componentes PrimeVue usados individualmente, `apiService` de `../services/apiService`, e helpers de `../utils/` conforme necessário.
5. Modele o estado com `ref`/`reactive` seguindo a nomenclatura já usada (`loading`, `saving`, `deleting`, `show*Dialog`, `current*`, `*FormErrors`, `pagination`/`currentPage`+`pageSize`+`totalRecords`, `sortField`, `sortOrder`, `searchQuery`).
6. Para a listagem, use `usePaginatedList` (referência: `Products.vue`; com filtros extras, `ChargeHistory.vue`), que já cobre a busca e os filtros do passo 9. Se a tela precisar de algo que ele não oferece, implemente `fetch<Feature>()` seguindo o padrão try/catch/finally da seção 4 (Erros), montando `URLSearchParams` com os parâmetros que o endpoint real espera (confirme `sortBy` vs `orderBy` com o backend).
7. Implemente `validate<Feature>Form()` local, populando um `reactive` de erros e retornando `boolean` — sem lib de validação externa.
8. Implemente `save`, `delete` (e ações específicas de domínio, ex. "pagar fatura") chamando `apiService.<verbo>` e recarregando a listagem (`fetch<Feature>()`) após sucesso; ajuste `currentPage`/`pagination.page` ao excluir o último item de uma página.
9. Adicione um `watch(searchQuery, ...)` com debounce de 400ms resetando para a página 1, e `watch` adicional para filtros extras, se houver.
10. Registre a rota em `src/router/index.js` como filha de `/dashboard` (herda `requiresAuth`), e adicione a entrada correspondente em `navigationItems` e `pageContextMap` em `src/layouts/DashboardLayout.vue`.
11. Escreva o `<style scoped>` reaproveitando as classes de bloco padrão (`page-header`, `card-toolbar`, `field-block`, `field-label`, `field-error`, `details-grid`, `dialog-actions`, `empty-state`, media query `@media (max-width: 959px)`) e as variáveis `--app-*` — não hardcode cores/raios.
12. Antes de concluir, rode `npm run lint` e `npm test` (não há `typecheck` configurado — ver seção 8) e valide manualmente a tela no navegador (`npm run serve`), conferindo o checklist de `LAYOUT_RULES.md`.

Não há fluxos alternativos relevantes (worker/job/CLI) neste repositório — é uma SPA puramente client-side consumindo uma API REST externa.

## 8. Estratégia de Testes

Testes unitários com Vitest + jsdom, em `tests/unit/**/*.spec.js` (configuração em `vitest.config.mjs`). Hoje cobrem `apiService`, `authHeader`, `billingDisplay`, `currency`, `currencyInput`, `formatDate`, `getInitials`, `normalizeMessages`, `usePaginatedList`, o guard do `router` e, em `tests/unit/billings/`, os diálogos `BillingPayDialog` e `BillingManagementDialog` (com `BillingEntryForm`, `BillingReversalDialog` e `OverpaymentConfirm`).

Testes de componente usam `@vue/test-utils`, com `apiService` simulado. Monte os diálogos com `openDialog`, de `tests/unit/billings/helpers.js`, e verifique o que o usuário vê, as chamadas à API e os eventos emitidos.

O workflow `.github/workflows/ci.yml` roda lint, testes e build apenas em PRs (ao abrir e a cada push neles), não no merge. O `deploy.yml` repete essas verificações antes de publicar uma tag.

As telas continuam sendo validadas manualmente com `npm run serve`, no navegador, contra um backend real (`VUE_APP_BACKEND_BASE_URL`).

## 9. Comandos Úteis

```bash
# instalar dependências
npm install

# desenvolvimento (hot-reload)
npm run serve

# build de produção
npm run build

# lint (com correção automática, via vue-cli-service lint)
npm run lint

# testes unitários
npm test
```

Não há comandos de `typecheck` ou `format` definidos em `package.json` — não invente.

## 10. Checklist antes de concluir uma alteração

* [ ] A implementação respeita as fronteiras arquiteturais existentes (componente de página → `apiService` → backend; sem `fetch` direto fora de `apiService`).
* [ ] Não foi replicado nenhum anti-padrão legado da seção 6 (Options API em telas novas, Bootstrap, FontAwesome ou `$vuetify`).
* [ ] Validações de formulário estão no próprio componente, seguindo o padrão `validate*Form` + `reactive` de erros.
* [ ] Erros de API são tratados com `try/catch/finally`, normalizados e exibidos via `<Message severity="error">`.
* [ ] Estilo novo usa as variáveis `--app-*` de `src/assets/dashboard-theme.css` e segue `LAYOUT_RULES.md`.
* [ ] Rotas novas estão sob `/dashboard` com `requiresAuth` (quando aplicável) e `navigationItems`/`pageContextMap` de `DashboardLayout.vue` foram atualizados juntos.
* [ ] `npm run lint` e `npm test` passam sem novos erros.
* [ ] A tela foi validada manualmente no navegador (`npm run serve`) contra um backend real, cobrindo o caminho principal e ao menos um caso de erro.
* [ ] Nenhuma mudança não relacionada foi introduzida.

## 11. Áreas de Atenção

* `src/components/SignIn.vue` e `SignUp.vue` ainda usam Options API — trate como candidatos a migração oportunista, não como padrão a seguir.
* Nomes de parâmetros de query (`sortBy` vs `orderBy`) variam por endpoint — sempre confira o contrato real do backend antes de assumir um nome.
* Os testes automatizados cobrem só parte dos diálogos de Faturas, nenhuma página, e não há typecheck — qualquer alteração de tela depende de validação manual cuidadosa no navegador.

## 12. Skills do Projeto

Guias de boas práticas instalados em `.agents/skills/`. Antes de começar, leia o `SKILL.md` das skills que se aplicam à tarefa e, dentro delas, só as referências do assunto em questão. Uma tarefa pode pedir mais de uma: uma tela nova com rota e testes usa as três.

| Skill | Use quando | Não precisa quando |
| --- | --- | --- |
| [`vue-best-practices`](.agents/skills/vue-best-practices/SKILL.md) | Criar, alterar ou revisar arquivos `.vue` e composables: reatividade, divisão de componentes, props e eventos, `v-model`, desempenho. | A mudança é só de texto, CSS ou função pura em `src/utils/`. |
| [`vue-router-best-practices`](.agents/skills/vue-router-best-practices/SKILL.md) | Mexer em `src/router/index.js`, em guards, em redirecionamentos ou em telas que leem parâmetros da rota. | A mudança só chama `router.push` para uma rota que já existe. |
| [`vue-testing-best-practices`](.agents/skills/vue-testing-best-practices/SKILL.md) | Criar ou corrigir testes em `tests/unit/`: componentes, composables, diálogos com teleport, chamadas assíncronas, testes intermitentes. | O teste é de uma função pura; siga os que já existem. |

### Quando a skill e o projeto divergem

As regras deste arquivo e de `LAYOUT_RULES.md` têm prioridade. Diferenças conhecidas:

| A skill recomenda | Neste projeto |
| --- | --- |
| TypeScript (`<script setup lang="ts">`) | JavaScript, sem TypeScript. |
| Ordem `<script>` → `<template>` → `<style>` | `<template>` → `<script setup>` → `<style scoped>` (seção 4). |
| Pinia e `@pinia/testing` | Vuex, só para o loading global. |
| Playwright para testes de ponta a ponta | Não instalado; as telas são validadas no navegador contra um backend real (seção 8). |
| `happy-dom` ou `@testing-library/vue` | `jsdom` e `@vue/test-utils`. |

Não instale bibliotecas nem mude essas convenções só porque uma skill recomenda.

### Manutenção

* `.claude/skills/` contém apenas links para `.agents/skills/`, e `skills-lock.json` registra a origem e a versão de cada skill. Não edite os arquivos das skills: regras próprias do projeto ficam neste arquivo.
* Ao instalar ou remover uma skill, atualize a tabela acima e faça o commit dos três juntos: `.agents/skills/`, `.claude/skills/` e `skills-lock.json`.
