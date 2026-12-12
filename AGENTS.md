# AGENTS.md — Guia do Projeto para Agentes de IA

Este arquivo descreve o projeto **Aprendizado** em detalhes suficientes para que um agente de IA possa entender a arquitetura, fazer modificações corretas e evitar erros comuns.

---

## 1. O que é o projeto

**Aprendizado** é uma **Progressive Web App (PWA)** educacional voltada para crianças em fase de alfabetização. Funciona como um jogo de flashcards com síntese de voz, sistema de pontuação e múltiplos modos de aprendizado.

A app roda **100% no navegador**, sem back-end, sem framework, sem bundler. É puro **HTML + CSS + JavaScript com ES Modules nativos**.

> ⚠️ Por usar ES Modules (`type="module"`), o projeto **não pode ser aberto via `file://`**. É obrigatório servir com um servidor HTTP local (ex.: `npx serve . --listen 3000`).

---

## 2. Tecnologias utilizadas

| Tecnologia | Uso |
|---|---|
| HTML5 semântico | Estrutura da página (`index.html`) |
| CSS Vanilla | Estilos gerais e das aventuras (`styles.css` e `space.css`) |
| JavaScript ES Modules | Toda a lógica do app (sem framework) |
| Web Speech API | Síntese de voz (TTS) — `speechSynthesis` |
| Web Audio API | Efeito sonoro de acerto |
| `<audio>` HTML | Áudios MP3 de encorajamento |
| Service Worker | Cache offline / PWA (`sw.js`) |
| localStorage | Persistência de `totalWords` e `selectedLanguage` |
| sessionStorage | Persistência de `highScore` durante a sessão |

---

## 3. Estrutura de arquivos

```
leitura/
├── index.html              # Única página HTML (SPA)
├── script.js               # Ponto de entrada — importa todos os módulos
├── styles.css              # Estilos globais (variáveis CSS, dark mode, animações)
├── space.css              # Tema espacial compartilhado por todos os jogos
├── sw.js                   # Service Worker para cache offline
├── manifest.webmanifest    # Manifesto da PWA
│
├── modules/                # Módulos ES — cada um com responsabilidade única
│   ├── state.js            # Estado global mutável + constantes + refs DOM
│   ├── deck.js             # Baralho: shuffle, buildDeck, nextFromDeck
│   ├── ui.js               # Helpers de UI: setMessage, renderStreak, celebrate, etc.
│   ├── audio.js            # Sons: playSuccessSound, playEncouragement
│   ├── speech.js           # TTS: getVoiceForLanguage, speakWord
│   ├── scoring.js          # Pontuação: calculateLevel, checkAchievements, resets
│   ├── render.js           # Renderização: renderWord, handleSyllableClick, helpBtn
│   ├── writing.js          # Modo Escrita: handleLetterClick, handleSlotClick
│   ├── mode.js             # Troca de modos: setMode, configs de Números/Escrita
│   ├── game.js             # Fluxo do jogo: loadNewWord, correctBtn, nextBtn, etc.
│   ├── random.js           # Fisher-Yates compartilhado
│   ├── flagsLogic.js       # Regras puras de Bandeiras do Mundo
│   ├── flagsMapLogic.js    # Status permitido, contexto e viewport do mapa
│   └── flags.js            # UI, estado e fluxo da partida de bandeiras
│   ├── mathLogic.js        # Regras puras, níveis e geração de contas
│   ├── adventureLogic.js   # Desafios, progresso por habilidade e revisões
│   ├── adventure.js        # Missões, perfis locais, painel e planetas
│   └── math.js             # UI, estado e fluxo da partida de Matemática
│
├── words.json              # Lista de palavras silabadas (ex.: "ca-sa", "bo-la")
├── phrases.json            # Lista de frases (ex.: "O gato mia")
├── letters.json            # Lista de letras do alfabeto
├── colors.json             # Cores com nome multilíngue e valor hex
├── writing.json            # Palavras para o modo Escrita com emoji/imagem
├── data/
│   ├── countries.json      # 193 Estados-membros da ONU, bandeiras e capitais locais
│   └── world-map.js        # Atlas ES local com 256 geometrias do @svg-maps/world
├── assets/
│   ├── space/              # Lumi, símbolos SVG e Nunito local com licença OFL
│   ├── flags/              # SVGs locais das bandeiras + SOURCE.md
│   └── maps/               # Atribuição/licença CC-BY-4.0 do atlas cartográfico
│
├── audio/                  # MP3s de encorajamento falados
└── icons/                  # Ícones da PWA (192px e 512px)
```

---

## 4. Grafo de dependências dos módulos

As importações seguem uma hierarquia estrita **sem dependências circulares**:

```
state.js      ← (nenhum import — base de tudo)
random.js     ← (nenhum import — Fisher-Yates compartilhado)
deck.js       ← state, random
ui.js         ← state
audio.js      ← state, ui
speech.js     ← state, ui
scoring.js    ← state, ui, audio
render.js     ← state, deck, speech, ui
game.js       ← state, deck, render, ui, scoring, audio, speech
writing.js    ← state, ui, audio, scoring, game
mode.js       ← state, deck, ui, game, render, speech
flagsLogic.js ← random
flagsMapLogic.js ← (nenhum import — regras puras de mapa)
flags.js      ← state, ui, flagsLogic, flagsMapLogic, data/world-map.js
mathLogic.js  ← random
math.js       ← state, audio, speech, mathLogic
adventureLogic.js ← random
adventure.js  ← state, audio, speech, adventureLogic
script.js     ← todos os módulos acima
```

> ⚠️ **Regra crítica**: `game.js` **não importa** `writing.js` nem `mode.js`. `render.js` **não importa** `writing.js`. Qualquer mudança que crie um ciclo quebrará o app silenciosamente no browser.

---

## 5. Estado global (`modules/state.js`)

Todo o estado mutável do jogo vive em um único objeto exportado `state`. Qualquer módulo que precise ler ou modificar o estado faz `import { state } from './state.js'` e acessa `state.propriedade` diretamente.

### Propriedades principais

```js
state.gameMode          // Modo ativo: 'syllables' | 'phrases' | 'letters' | 'numbers' | 'colors' | 'writing' | 'flags' | 'math'
state.words             // Array de itens ativos no deck (formato interno varia por modo — ver seção 6)
state.deck              // Array de índices embaralhados de state.words
state.idx               // Posição atual no deck
state.usedHelp          // Se o jogador usou ajuda na rodada atual (boolean)
state.streak            // Sequência de acertos consecutivos sem ajuda
state.high              // Recorde de sequência da sessão
state.totalWords        // Acertos totais acumulados (persistido em localStorage)
state.sessionWords      // Acertos na sessão atual (resetável)
state.level             // Nível atual do jogador (calculado a cada 4 acertos)
state.selectedLanguage  // Idioma selecionado ('pt-BR' | 'en-US' | 'es-ES' | 'de-DE' | 'ru-RU')
state.numbersRange      // { min, max } para o modo Números
state.writingExtraLetters // Quantidade de letras distratoras no modo Escrita

// Dados dos JSONs (carregados em script.js via fetch)
state.dbSyllables       // Array de strings (words.json)
state.dbPhrases         // Array de strings (phrases.json)
state.dbLetters         // Array de strings (letters.json)
state.dbColors          // Array de objetos (colors.json)
state.dbWriting         // Array de objetos (writing.json)
state.dbCountries       // Array de 193 países (data/countries.json)

// Estado interno do modo Escrita
state.writingWordData   // Objeto { word, image } da palavra atual
state.writingPool       // Array de letras embaralhadas (corretas + distratoras)
state.writingSlots      // Array de { letter, poolIndex } | null para cada slot
state.writingUsedIndices // Set de índices do pool já usados

// Estado da partida Bandeiras do Mundo
state.flagsCountries       // 30 países sorteados sem repetição
state.flagsIndex           // índice da bandeira atual (0–29)
state.flagsTotal           // total de pontos da partida
state.flagsRoundPoints     // pontos disponíveis na rodada atual
state.flagsHintsUsed       // dicas usadas na rodada atual (0–4)
state.flagsExtraLetters    // quantidade de extras selecionada (0, 2, 4 ou 6)
state.flagsRevealedIndices // Set de posições reveladas por dicas
state.flagsAnswerSlots     // letras montadas, com poolIndex/revealed
state.flagsLetterPool      // letras corretas + extras embaralhadas
state.flagsPreloadedAssets  // assets das proximas bandeiras ja solicitados pela UI
state.flagsStatus           // 'playing' | 'correct' | 'revealed'
state.flagsMapOpen          // se o dialogo regional esta visivel
state.flagsMapReturnFocus   // elemento que abriu o painel e recebe o foco ao fecha-lo

// Estado do treino de Matemática (operação + nível escolhidos)
state.mathOperation         // 'addition' | 'subtraction' | 'multiplication' | 'division'
state.mathLevel             // índice do nível dentro da operação (0-based)
state.mathScore             // pontos do treino atual (sem fim, festa a cada 10)
state.mathMistakes          // erros do treino atual
state.mathAnswered          // perguntas respondidas no treino atual
state.mathQuestion          // { type: 'choice'|'input', problem } da rodada atual
state.mathQuestionStatus    // 'idle' | 'answering' | 'transitioning' | 'review'
state.mathGameStarted       // controla a tela independente de Matemática
```

O objeto `el` (também em `state.js`) contém todas as referências DOM pré-capturadas via `getElementById`. Sempre use `el.nomeDoElemento` em vez de chamar `document.getElementById` diretamente nos módulos.

---

## 6. Modos de jogo

### Como `state.words` é preenchido em cada modo

| Modo | Fonte | Formato de cada item em `state.words` |
|---|---|---|
| `syllables` | `words.json` | String com hífens: `"ca-sa"` |
| `phrases` | `phrases.json` | String com espaços: `"O gato mia"` |
| `letters` | `letters.json` | String de 1 caractere: `"A"` |
| `numbers` | Gerado dinamicamente | String numérica: `"0"`, `"1"`, ..., `"10"` |
| `colors` | `colors.json` | JSON serializado: `JSON.stringify({ name: {...}, color: "#..." })` |
| `writing` | `writing.json` | JSON serializado: `JSON.stringify({ word: "GATO", image: "🐱" })` |
| `math` | Gerado dinamicamente | Treino independente: operação + nível escolhidos, só contas daquele nível, sem fim |

> ⚠️ Nos modos `colors` e `writing`, os itens são armazenados como **strings JSON** em `state.words`. Ao renderizar, é necessário fazer `JSON.parse(text)` para recuperar o objeto.

---

## 7. Fluxo principal do jogo

```
Usuário seleciona modo
  → setMode(mode)              [mode.js]
      → state.words = [...]
      → buildDeck()            [deck.js]   — embaralha índices
      → loadNewWord()          [game.js]

loadNewWord()
  → nextFromDeck()             [deck.js]   — avança idx
  → renderWord(text, false)    [render.js] — exibe o item
  → getWordDifficulty(text)    [render.js] — badge de dificuldade

Usuário interage:
  → clica em sílaba/botão      → handleSyllableClick() [render.js] — fala via TTS
  → clica "Acertei"            → correctBtn listener   [game.js]
  → clica "Próxima"            → nextBtn listener      [game.js]
  → clica "Mostrar sílabas"    → helpBtn listener      [render.js]

correctBtn (acerto sem ajuda):
  → state.streak++, state.totalWords++
  → renderStreak(), updateProgress(), playSuccessSound()
  → updateHighScore()          [scoring.js]
  → checkAchievements()        [scoring.js]
  → setTimeout(loadNewWord, 650)
```

---

## 8. Modo Escrita — fluxo especial

No modo `writing`, os botões `correctBtn` e `nextBtn` ficam **ocultos**. A progressão é automática.

```
renderWritingUI()                    [render.js]
  → gera HTML com slots e letras
  → window.handleLetterClick = ...   [writing.js — exposto globalmente]
  → window.handleSlotClick = ...     [writing.js — exposto globalmente]
  → botão Ouvir chama speakWord em um listener [speech.js]

handleLetterClick(poolIndex)         [writing.js]
  → preenche próximo slot vazio
  → se todos os slots cheios → checkWritingAnswer()

checkWritingAnswer()                 [writing.js]
  → acerto → pontua + advanceAfterFeedback(1200)
  → erro   → pisca vermelho + limpa slots após 600ms
```

> ⚠️ `handleLetterClick` e `handleSlotClick` são expostos em `window` porque o HTML gerado dinamicamente em `renderWritingUI` usa `onclick="handleLetterClick(i)"` inline. Isso é intencional e necessário.

### 8.1. Mapa regional das Bandeiras

Depois de `flagsStatus` mudar para `correct` ou `revealed`, o botão da bandeira habilita o diálogo de localização. Em `playing`, inclusive após erro ou dica parcial, o botão permanece desabilitado. `flagsMapLogic.js` escolhe o alvo e vários países de contexto apenas para calcular a `viewBox` regional inicial; o renderer sempre desenha as **256 geometrias do atlas local**, com o alvo por último e em vermelho e os demais países em branco — inclusive quando aparecem apenas cortados na borda da viewport. Ao afastar até o limite, a `viewBox` é exatamente o atlas mundial `0 0 1010 666`. Uma cópia de continuidade do atlas só é desenhada quando a viewport cruza o antimeridiano, preservando o contexto de ilhas como Kiribati sem duplicar o mapa-múndi. A UI guarda a viewport-base, o foco visual do país-alvo, sua capital e o nível de zoom; os controles **− Afastar** e **+ Aproximar** recalculam a `viewBox` sem acumular arredondamentos. Ao aproximar, o foco combinado mantém tanto o alvo quanto a capital visíveis, e o fechamento limpa esse estado temporário. Nada disso altera pontuação, índice, resposta ou controles da próxima rodada.

O SVG é criado pela UI com paths do único atlas `data/world-map.js`, sem `<script>`, `fetch` ou URL remota inserida. O país-alvo usa somente sua geometria vermelha; **nunca** criar marcador circular vermelho ou `.flags-map-target-marker`. Cada registro em `data/countries.json` possui uma capital offline (`namePtBr`, `latitude`, `longitude`), obtida de `P36` e `P625` da Wikidata em 2026-08-03 e embutida no arquivo estático. `getFlagMapCapitalPoint` projeta essas coordenadas na Mercator do atlas; o ponto preto `.flags-map-capital-marker` e o texto `.flags-map-capital-label` são a única exceção circular e ficam sobre a capital, inclusive no antimeridiano. O diálogo possui botão de fechamento, controles de zoom associados ao SVG, Escape, legenda textual e mantém o foco sem movê-lo ao trocar de rodada.

### 8.2. Matemática — fluxo especial

A tela `mathConfig` oferece aventuras e treino livre. Os dois são independentes do deck global e de `totalWords`. No treino livre, toque em uma operação e em um nível para iniciar `startMathGame`. A operação e o nível ficam fixos. Acertos valem +1 e erros −2 com piso em zero. O formato depende da paridade do placar. A cada 10 pontos o planeta muda de cor. Um erro passa a `review`, com solução e modelo de apoio de `describeMathProblem`. O botão Outra conta sai da revisão. Níveis pausa o treino, cancelando o temporizador de acerto. Se o jogador retomar nesse estado, carregue a próxima conta.

- **Soma** (5 níveis): até 5, até 10, dezena + unidade, sem vai-um, com vai-um.
- **Subtração** (5 níveis): até 5, até 10, dezenas exatas, sem empréstimo, com empréstimo.
- **Multiplicação** (10 níveis): tabuada do 2 ao 10, uma por nível (fatores 0–10 em ordem aleatória), + misturada.
- **Divisão** (10 níveis): dividindo por 2 ao 10, sempre exata com resto 0 (quociente 0–10), + misturada.

`mathLogic.js` deve permanecer livre de DOM e concentrar a geração das contas e das alternativas, para testes determinísticos. A fonte canônica das operações e níveis é `MATH_OPERATIONS`; a UI monta os botões de operação/nível a partir dela (lazy, ao abrir a configuração).

---

### 8.3. Aventuras matemáticas

`initAdventure` é registrado em `script.js`. A tela `#adventure` pode ser aberta pelo menu ou pela configuração da matemática. `state.adventure` contém a rodada ativa ou `null`. Os atalhos de leitura são ignorados em menus, diálogos e aventuras.

`adventureLogic.js` é puro. `SKILLS` define seis habilidades, cada uma com três faixas. `nextChallenge` aceita um gerador de aleatoriedade para testes. `recordSolution` devolve um novo progresso. Cada resolução vale uma estrela, uma única vez, mesmo com apoio. Pedir dica ou errar distingue a resolução de um acerto independente. Ouvir o enunciado e usar objetos são ações livres.

`state.progress` guarda estatísticas, revisões, contagem diária e planeta escolhido. `state.profile` identifica o perfil local. A chave `aprendizado.aventura.v1` recebe os sufixos `.0`, `.1` e `.2` para o progresso, `.profile` para a seleção e `.effects` para sons de recompensa. Os horários seguem o dia local. Os placares de leitura e do treino livre não usam esses perfis. Consulte o README para critérios de revisão e dificuldade.

---

## 9. JSONs de dados — esquemas

### `words.json`
```json
["ca-sa", "bo-la", "ga-to"]
```
Sílabas separadas por hífen. Palavras monossilábicas não têm hífen.

### `phrases.json`
```json
["O gato mia", "A lua brilha no céu"]
```
Frases completas separadas por espaço.

### `letters.json`
```json
["A", "B", "C", "D"]
```
Letras individuais maiúsculas.

### `colors.json`
```json
[
  {
    "name": { "pt-BR": "Vermelho", "en-US": "Red", "es-ES": "Rojo", "de-DE": "Rot", "ru-RU": "Красный" },
    "color": "#ef4444"
  }
]
```
`name` é sempre um objeto com os 4 idiomas suportados. `color` é um valor CSS válido.

### `writing.json`
```json
[
  { "word": "GATO", "image": "🐱" },
  { "word": "MESA", "image": null }
]
```
`word` deve estar em **MAIÚSCULAS** (o modo Escrita é case-sensitive).
`image` pode ser um emoji string ou `null` (quando null, exibe apenas o botão de ouvir).

### `data/countries.json`
```json
{
  "code": "BR",
  "namePtBr": "Brasil",
  "flagAsset": "assets/flags/br.svg",
  "capital": {
    "namePtBr": "Brasília",
    "latitude": -15.793889,
    "longitude": -47.882778
  }
}
```
Cada um dos 193 países deve ter uma capital local. As coordenadas são geográficas em graus e são projetadas no SVG Mercator do atlas somente no cliente; não consultar serviço remoto em runtime.

---

## 10. Idiomas suportados

| Código | Idioma |
|---|---|
| `pt-BR` | Português (Brasil) — padrão |
| `en-US` | English (US) |
| `es-ES` | Español (España) |
| `de-DE` | Deutsch (Deutschland) |
| `ru-RU` | Русский (Russian) |

O idioma afeta: seleção de voz TTS, nome das cores e nome dos números (0–20).
Os modos `syllables` e `phrases` **sempre usam `pt-BR`** independente do idioma selecionado.

---

## 11. Sistema de pontuação e progressão

- **Sequência (`streak`)**: acertos consecutivos sem usar ajuda. Zera ao pular ou usar ajuda.
- **Recorde (`high`)**: maior streak da sessão. Salvo em `sessionStorage`.
- **Total (`totalWords`)**: soma de todos os acertos históricos. Salvo em `localStorage`.
- **Nível**: `Math.floor(totalWords / 4) + 1`. Sobe a cada 4 acertos.
- **Mascote**: a Lumi acompanha a atividade. O planeta parte da cor escolhida na coleção e muda de tom a cada nível.
- **Conquistas**: exibidas em popup em 5, 20 e 50 acertos totais, e a cada level-up.

---

## 12. Service Worker e cache offline

O arquivo `sw.js` usa a estratégia **Cache First** com fallback para rede. Ao modificar qualquer arquivo do projeto (especialmente os módulos), **incremente o `CACHE_NAME`** (ex.: `v4` → `v5`) para que os usuários recebam a versão atualizada e o cache antigo seja descartado.

A instalação usa o parâmetro de versão build nos recursos de APP_ASSETS para evitar reaproveitar o cache HTTP antigo. Cada worker consulta somente seu próprio CACHE_NAME e ignora a query na leitura offline.

O shell da aplicação, o atlas único `data/world-map.js` e sua atribuição ficam em `APP_ASSETS`. As 193 bandeiras locais ficam em `FLAG_ASSETS`, separadas de `APP_ASSETS`, e são adicionadas ao cache com um loop estritamente sequencial (`await cache.add(...)`) dentro do `event.waitUntil` do install. O `skipWaiting()` só é solicitado pela interface para uma atualização pronta, garantindo que a partida funcione offline mesmo para países ainda não vistos e sem requisitar bandeiras simultaneamente. A UI continua carregando a bandeira atual e, no máximo, a próxima para manter a transição visual responsiva.

```js
// sw.js — linha 1
const CACHE_NAME = 'aprendizagem-cache-v18'; // ← incrementar a cada deploy
```

Todos os módulos em `modules/*.js` e o atlas `data/world-map.js` precisam estar listados no array `APP_ASSETS` do `sw.js`.

### Atualização de versão via botão

Quando um SW novo termina de instalar e fica `waiting` com um controller ativo (ou seja, não é a primeira instalação), o `script.js` exibe o botão **⬆ Atualizar** (`#updateAppBtn`, escondido com `hidden`) nos ajustes e `#homeUpdateBtn` no menu. A primeira instalação não força recarga. O toque chama `SKIP_WAITING` no worker pendente e o `controllerchange` recarrega o app uma única vez (guardas `controllerChangeHandled` + `sessionStorage`). Nunca reintroduzir `skipWaiting` automático na detecção (`updatefound`/`statechange`): a troca de versão no meio de uma partida assustaria a criança.

### Telas das atividades

As atividades compartilham `.game-shell`, `.game-nav` e `.scene` em `space.css`. A cena combina a Lumi, o planeta e o horizonte local. O treino e o jogo das bandeiras usam a mesma barra de progresso com foguete da leitura. O menu de ajustes da leitura abre em #practiceSettings. A tela #practice começa oculta e setMode a exibe. Ao sair, cancele state.practiceTimer para impedir que o avanço automático da rodada anterior altere a próxima atividade.

### Menus sem caixa

`#modeSelection` e `#mathConfig` não usam o visual de cartão centralizado (`.mode-card` com fundo/borda): o CSS os transforma em seções estáticas de página (`position: static`, sem fundo). Não reintroduzir overlay-caixa nesses dois; os demais configs (Números, Escrita, Bandeiras) continuam como overlays compactos.

---

## 13. Convenções e regras para modificações

### ✅ Fazer
- Sempre modificar `state.x` para alterar estado (nunca criar variáveis locais soltas que deveriam ser globais).
- Usar `el.nomeDoElemento` para acessar o DOM (evitar `document.getElementById` nos módulos).
- Ao adicionar um novo modo de jogo: atualizar `setMode()` em `mode.js`, `renderWord()` em `render.js`, `stripHyphens()` e `getWordDifficulty()` em `render.js`, e os listeners em `game.js`.
- Para modos em tela cheia e com fluxo próprio (como Bandeiras e Matemática), não encaixar o fluxo no deck global; registrar o módulo em `script.js`, os elementos em `state.js`, os assets no `sw.js` e excluir o modo dos atalhos genéricos de `game.js`.
- Ao adicionar um novo JSON de dados: carregar em `initGame()` no `script.js` e adicionar a propriedade correspondente em `state.js`.
- **Ao modificar qualquer arquivo `.js`, incrementar a versão do `<script>` em `index.html` e o `CACHE_NAME` em `sw.js`** (ver seção 13.1).
- Manter o `AGENTS.md` atualizado ao fazer mudanças estruturais.

### ❌ Não fazer
- Criar dependências circulares entre módulos (ver seção 4).
- Chamar `document.getElementById` dentro dos módulos — usar `el` de `state.js`.
- Abrir o `index.html` diretamente via `file://` — sempre usar servidor HTTP.
- Adicionar novos arquivos `.js` sem listá-los no `sw.js` (o cache offline ficará desatualizado).
- Expor funções em `window` desnecessariamente — apenas `speakWord`, `handleLetterClick` e `handleSlotClick` precisam estar no escopo global.
- Esquecer de atualizar a versão do `<script>` após modificar módulos JS — o browser pode servir código antigo do cache.

---

## 13.1. Versionamento de cache (cache busting)

O browser e o Service Worker podem guardar em cache versões antigas dos arquivos JS. Para garantir que o usuário sempre carregue o código mais recente após qualquer modificação, atualize também `SERVICE_WORKER_VERSION` em `script.js`, os testes de versão e o validador de build. Mantenha as seguintes versões em conjunto.

### 1. Tag `<script>` em `index.html`

A querystring `?v=X.Y.Z` força o browser a buscar o arquivo novamente mesmo que ele esteja em cache.

```html
<!-- index.html — linha do script de entrada -->
<script type="module" src="script.js?v=2.1.11"></script>
<!--                                   ^^^^^ incrementar aqui -->
```

Regra de incremento sugerida:

| Tipo de mudança | Exemplo | Versão |
|---|---|---|
| Bugfix ou ajuste pequeno | corrigir um import errado | `2.0.0` → `2.0.1` |
| Nova funcionalidade ou módulo | novo modo de jogo | `2.0.1` → `2.1.0` |
| Refatoração estrutural grande | reorganizar módulos | `2.1.0` → `3.0.0` |

### 2. `CACHE_NAME` em `sw.js`

O Service Worker usa o nome do cache para invalidar versões antigas. Sempre incrementar junto com a versão do `<script>`.

```js
// sw.js — linha 1
const CACHE_NAME = 'aprendizagem-cache-v18'; // ← incrementar aqui
```

### Resumo: o que atualizar a cada modificação em JS

```
✅ index.html  →  <script type="module" src="script.js?v=NOVA_VERSAO">
✅ sw.js       →  const CACHE_NAME = 'aprendizagem-cache-vN';
```

> ⚠️ Se apenas um dos dois for atualizado, o comportamento pode ser inconsistente entre aberturas com e sem Service Worker ativo.

---

## 14. Como rodar localmente

```powershell
# Na pasta do projeto
npx serve . --listen 3000
# Abrir: http://localhost:3000
```

Alternativas:
```powershell
python -m http.server 3000
# ou extensão "Live Server" do VS Code
```

---

## 15. Atalhos de teclado (usuário final)

| Tecla | Ação |
|---|---|
| `Enter` | Acertei sozinho(a) |
| `Espaço` | Próxima palavra |
| `H` | Mostrar/esconder sílabas |

> Os atalhos são desabilitados quando o foco está em `<input>` ou `<textarea>`, e em botões, nos menus, nos diálogos e nos modos com controles próprios (Escrita, Bandeiras e Matemática).
