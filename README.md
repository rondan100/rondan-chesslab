# Rondan ChessLab

Aplicação web full-stack inspirada no **ChessRiddle**, voltada para análise estatística pessoal por abertura (ECO) e treino de cálculo profundo multi-lances a partir de partidas reais do **Chess.com**.

## Funcionalidades Implementadas

1. **Integração Chess.com (Default: `rondann`)**
   - Busca preenchida por padrão com `rondann`, filtro de período (últimos **1, 3 ou 6 meses**) e ritmo (**Todos, Rapid, Blitz, Bullet**).
   - API Route Next.js (`GET /api/chesscom`) consumindo `https://api.chess.com/pub/player/{username}/games/archives`, fazendo parsing dos PGNs, extração de ECO/aberturas e normalização dos resultados.
   - Análise local com **Stockfish WASM** executando em **Web Worker** no navegador (zero configuração de servidor).

2. **Dashboard Estatístico por Abertura (ECO)**
   - Gráficos interativos (`recharts`) e tabela ordenável separada por **Brancas** e **Pretas**.
   - Taxa de Vitória / Empate / Derrota, **ACPL geral**, **ACPL nos primeiros 15 lances** e taxa de **Inaccuracies, Mistakes e Blunders a cada 100 lances**.
   - Destaque automático para as **3 Maiores Fraquezas** com botão direto para treinar a abertura crítica.

3. **Modo Treino Estilo ChessRiddle (Árvore de Variantes & Visualização)**
   - Extração automática de posições críticas onde o jogador cometeu `mistake` ou `blunder` (perda ≥ 100 cp).
   - Exige o cálculo e execução da **linha principal completa (3 a 5 semi-lances)** contra as respostas do Stockfish.
   - Modo opcional **Cálculo às Cegas**:
     - *Ocultar Últimos Lances*: exibe o tabuleiro 2 semi-lances antes da posição crítica + notação dos lances ocultos.
     - *Visualizar Posição Final*: congela o tabuleiro enquanto você calcula toda a sequência mentalmente (por clique ou entrada SAN/UCI).
   - Filtros por abertura específica (ex: Defesa Benoni, Defesa Siciliana, Caro-Kann), severidade e cor.

4. **Persistência Local (IndexedDB)**
   - Partidas analisadas do `rondann` são salvas automaticamente no **IndexedDB**, evitando reprocessamento em visitas futuras.

## Como Executar

```bash
npm install
npm run dev
```

Acesse `http://localhost:3000`.

### Acessar pelo Celular (mesmo Wi-Fi)

```bash
npm run dev:mobile
```

Abra `http://<SEU_IP_LOCAL>:3000` no navegador do celular.

### Publicar na Nuvem (Acesso de Qualquer Lugar — 4G/5G)

O projeto é 100% compatível com **Vercel** (plano gratuito):
- O backend `/api/chesscom` roda como Serverless Function.
- O Stockfish WASM (`public/stockfish/`) é copiado automaticamente no build e roda no navegador do dispositivo.
- O cache IndexedDB funciona localmente em cada dispositivo.

```bash
npx vercel
```

