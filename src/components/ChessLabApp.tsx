"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BarChart3,
  ListChecks,
  AlertCircle,
  Trophy,
  Sparkles,
  ExternalLink,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  Flame,
  Cpu,
  Square,
} from "lucide-react";
import type {
  AnalysisProgress,
  AnalyzedGame,
  ChessComFetchResponse,
  PeriodMonths,
  RawChessGame,
  TacticalPuzzle,
  TimeClassFilter,
} from "@/types/chess";
import {
  aggregateByOpening,
  collectAllPuzzles,
  computeOverallSummary,
  computeTopWeaknesses,
} from "@/lib/analytics";
import { analyzeGameWithStockfish } from "@/lib/game-analyzer";
import { getSharedStockfishClient } from "@/lib/stockfish-client";
import {
  clearCachedAnalysesForUser,
  loadCachedAnalysesForUser,
  loadSolvedPuzzleIds,
  saveCachedAnalysis,
  saveSolvedPuzzleIds,
} from "@/lib/storage";
import { buildDemoDataset } from "@/lib/demo-games";
import { ControlsBar } from "./ControlsBar";
import { AnalysisProgressBanner } from "./AnalysisProgressBanner";
import { SummaryCards } from "./SummaryCards";
import { TopWeaknessesCard } from "./TopWeaknessesCard";
import { OpeningDashboard } from "./OpeningDashboard";
import { ChessRiddleTrainer } from "./ChessRiddleTrainer";
import { GamesExplorer } from "./GamesExplorer";

export function ChessLabApp() {
  const [username, setUsername] = useState("rondann");
  const [months, setMonths] = useState<PeriodMonths>(3);
  const [timeClass, setTimeClass] = useState<TimeClassFilter>("all");
  const [depth, setDepth] = useState<number>(11);
  const [gameLimit, setGameLimit] = useState<number>(30);

  // Clean training-first UI: secondary panels start collapsed and expand on demand
  const [showControls, setShowControls] = useState(false);
  const [showWeaknessesSection, setShowWeaknessesSection] = useState(false);
  const [showOpeningsSection, setShowOpeningsSection] = useState(false);
  const [showGamesSection, setShowGamesSection] = useState(false);

  const [fetchData, setFetchData] = useState<ChessComFetchResponse | null>(null);
  const [isFetching, setIsFetching] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const [analyzedMap, setAnalyzedMap] = useState<Record<string, AnalyzedGame>>({});
  const [solvedIds, setSolvedIds] = useState<string[]>([]);

  // Filters passed down to ChessRiddle trainer when jumping from Dashboard / Weaknesses
  const [trainerOpeningFilter, setTrainerOpeningFilter] = useState<string>("all");
  const [selectedPuzzleId, setSelectedPuzzleId] = useState<string | null>(null);

  const [progress, setProgress] = useState<AnalysisProgress>({
    isRunning: false,
    totalGames: 0,
    completedGames: 0,
    cachedGames: 0,
    currentGameLabel: "",
    currentMove: 0,
    totalMovesInCurrentGame: 0,
    depth: 11,
    engineStatus: "idle",
  });

  const abortRef = useRef<AbortController | null>(null);
  const trainerSectionRef = useRef<HTMLDivElement | null>(null);

  // Load solved puzzles from localStorage once on mount
  useEffect(() => {
    setSolvedIds(loadSolvedPuzzleIds());
  }, []);

  const hydrateCacheForUser = useCallback(async (targetUser: string) => {
    const cached = await loadCachedAnalysesForUser(targetUser);
    setAnalyzedMap(cached);
    return cached;
  }, []);

  const fetchGames = useCallback(
    async (opts?: {
      targetUser?: string;
      targetMonths?: PeriodMonths;
      targetTimeClass?: TimeClassFilter;
      targetLimit?: number;
    }) => {
      const u = (opts?.targetUser ?? username).trim() || "rondann";
      const m = opts?.targetMonths ?? months;
      const tc = opts?.targetTimeClass ?? timeClass;
      const lim = opts?.targetLimit ?? gameLimit;

      setIsFetching(true);
      setFetchError(null);

      try {
        await hydrateCacheForUser(u);
        const query = new URLSearchParams({
          username: u,
          months: String(m),
          timeClass: tc,
          limit: String(lim),
        });
        const res = await fetch(`/api/chesscom?${query.toString()}`);
        const payload = await res.json();
        if (!res.ok) {
          throw new Error(payload?.error || "Falha ao consultar API do Chess.com.");
        }
        setFetchData(payload as ChessComFetchResponse);
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : "Erro inesperado ao buscar partidas do Chess.com.";
        setFetchError(msg);
      } finally {
        setIsFetching(false);
      }
    },
    [username, months, timeClass, gameLimit, hydrateCacheForUser]
  );

  // Auto-load default user `rondann` on initial mount
  useEffect(() => {
    void fetchGames({
      targetUser: "rondann",
      targetMonths: 3,
      targetTimeClass: "all",
      targetLimit: 30,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLoadDemo = useCallback(async () => {
    setFetchError(null);
    const u = username.trim() || "rondann";
    await hydrateCacheForUser(u);
    const demo = buildDemoDataset(u, months, timeClass);
    setFetchData(demo);
  }, [username, months, timeClass, hydrateCacheForUser]);

  const stopAnalysis = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setProgress((prev) => ({
      ...prev,
      isRunning: false,
      engineStatus: "idle",
    }));
  }, []);

  const runAnalysisQueue = useCallback(
    async (gamesToAnalyze: RawChessGame[]) => {
      if (gamesToAnalyze.length === 0) return;

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      const activeUser = (fetchData?.username || username || "rondann").toLowerCase();

      setProgress({
        isRunning: true,
        totalGames: gamesToAnalyze.length,
        completedGames: 0,
        cachedGames: Object.keys(analyzedMap).length,
        currentGameLabel: "Inicializando motor Stockfish WASM...",
        currentMove: 0,
        totalMovesInCurrentGame: 0,
        depth,
        engineStatus: "loading",
      });

      const engine = getSharedStockfishClient();

      try {
        await engine.init();

        for (let idx = 0; idx < gamesToAnalyze.length; idx++) {
          if (controller.signal.aborted) break;
          const game = gamesToAnalyze[idx];
          const label = `${game.eco} ${game.openingName} vs. ${game.opponentUsername}`;

          setProgress((prev) => ({
            ...prev,
            engineStatus: "analyzing",
            completedGames: idx,
            currentGameLabel: label,
            currentMove: 0,
            totalMovesInCurrentGame: game.moveCount * 2,
          }));

          const result = await analyzeGameWithStockfish({
            game,
            username: activeUser,
            engine,
            depth,
            signal: controller.signal,
            onMoveProgress: (ply, totalPlies) => {
              setProgress((prev) => ({
                ...prev,
                currentMove: ply,
                totalMovesInCurrentGame: totalPlies,
              }));
            },
          });

          await saveCachedAnalysis(result);
          setAnalyzedMap((prev) => ({
            ...prev,
            [game.id]: result,
          }));

          setProgress((prev) => ({
            ...prev,
            completedGames: idx + 1,
            cachedGames: prev.cachedGames + 1,
          }));
        }

        setProgress((prev) => ({
          ...prev,
          isRunning: false,
          engineStatus: "ready",
        }));
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          setProgress((prev) => ({
            ...prev,
            isRunning: false,
            engineStatus: "idle",
          }));
          return;
        }
        setProgress((prev) => ({
          ...prev,
          isRunning: false,
          engineStatus: "error",
          errorMessage:
            err instanceof Error
              ? err.message
              : "Falha ao executar análise Stockfish WASM.",
        }));
      }
    },
    [fetchData?.username, username, analyzedMap, depth]
  );

  const handleStartBatchAnalysis = useCallback(() => {
    const games = fetchData?.games ?? [];
    const pending = games.filter((g) => !analyzedMap[g.id]);
    void runAnalysisQueue(pending);
  }, [fetchData?.games, analyzedMap, runAnalysisQueue]);

  const handleAnalyzeSingleGame = useCallback(
    (game: RawChessGame) => {
      void runAnalysisQueue([game]);
    },
    [runAnalysisQueue]
  );

  const handleClearCache = useCallback(async () => {
    const activeUser = (fetchData?.username || username || "rondann").toLowerCase();
    await clearCachedAnalysesForUser(activeUser);
    setAnalyzedMap({});
  }, [fetchData?.username, username]);

  const handleMarkPuzzleSolved = useCallback((puzzleId: string) => {
    setSolvedIds((prev) => {
      if (prev.includes(puzzleId)) return prev;
      const next = [...prev, puzzleId];
      saveSolvedPuzzleIds(next);
      return next;
    });
  }, []);

  const games = useMemo(() => fetchData?.games ?? [], [fetchData]);

  const summary = useMemo(
    () => computeOverallSummary(games, analyzedMap),
    [games, analyzedMap]
  );

  const openings = useMemo(
    () => aggregateByOpening(games, analyzedMap),
    [games, analyzedMap]
  );

  const topWeaknesses = useMemo(
    () => computeTopWeaknesses(openings),
    [openings]
  );

  const allPuzzles = useMemo(
    () => collectAllPuzzles(games, analyzedMap),
    [games, analyzedMap]
  );

  const solvedInCurrentPool = useMemo(
    () => allPuzzles.filter((p) => solvedIds.includes(p.id)).length,
    [allPuzzles, solvedIds]
  );

  const pendingGamesCount = Math.max(0, games.length - summary.analyzedGames);

  const scrollToTrainer = useCallback(() => {
    if (trainerSectionRef.current) {
      trainerSectionRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, []);

  const handleTrainOpening = useCallback(
    (openingFamily: string) => {
      setTrainerOpeningFilter(openingFamily);
      setSelectedPuzzleId(null);
      scrollToTrainer();
    },
    [scrollToTrainer]
  );

  const handleOpenPuzzle = useCallback(
    (puzzle: TacticalPuzzle) => {
      setTrainerOpeningFilter("all");
      setSelectedPuzzleId(puzzle.id);
      scrollToTrainer();
    },
    [scrollToTrainer]
  );

  const profile = fetchData?.profile;

  return (
    <div className="chess-grid-bg min-h-screen pb-14">
      {/* Minimal Sticky Top Header */}
      <header className="sticky top-0 z-30 border-b border-slate-800/70 bg-[#090c11]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-3 py-2.5 sm:px-6">
          {/* Brand */}
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-400 to-cyan-500 text-base font-black text-slate-950 shadow shadow-emerald-500/20">
              ♞
            </div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-extrabold tracking-tight text-white sm:text-base">
                Rondan ChessLab
              </h1>
              {profile && (
                <a
                  href={profile.url || "#"}
                  target="_blank"
                  rel="noreferrer"
                  className="hidden items-center gap-1 rounded-md border border-slate-800 bg-[#101620] px-2 py-0.5 font-mono-chess text-[11px] font-medium text-slate-300 transition hover:border-emerald-500/40 hover:text-emerald-300 sm:inline-flex"
                >
                  <span>{profile.username}</span>
                  {profile.ratings.rapid && (
                    <span className="text-emerald-400">• {profile.ratings.rapid}</span>
                  )}
                  <ExternalLink className="h-2.5 w-2.5 opacity-60" />
                </a>
              )}
            </div>
          </div>

          {/* Right compact controls */}
          <div className="flex items-center gap-2">
            {progress.isRunning ? (
              <button
                type="button"
                onClick={stopAnalysis}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500/20 px-2.5 py-1.5 text-xs font-semibold text-rose-300 ring-1 ring-rose-500/40 transition hover:bg-rose-500/30"
              >
                <Square className="h-3 w-3 fill-current" />
                <span className="hidden sm:inline">Pausar</span>
              </button>
            ) : (
              pendingGamesCount > 0 && (
                <button
                  type="button"
                  onClick={handleStartBatchAnalysis}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500/20 px-2.5 py-1.5 text-xs font-semibold text-cyan-200 ring-1 ring-cyan-500/40 transition hover:bg-cyan-500/30"
                >
                  <Cpu className="h-3.5 w-3.5" />
                  <span>Analisar ({pendingGamesCount})</span>
                </button>
              )
            )}

            <button
              type="button"
              onClick={() => setShowControls((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                showControls
                  ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-300"
                  : "border-slate-800 bg-[#101620] text-slate-300 hover:border-slate-700 hover:text-white"
              }`}
              title="Alterar usuário, período, ritmo ou profundidade do Stockfish"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Importar / Config</span>
              <span className="sm:hidden">Config</span>
              {showControls ? (
                <ChevronUp className="h-3.5 w-3.5 opacity-70" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5 opacity-70" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="mx-auto max-w-6xl space-y-4 px-3 pt-4 sm:px-6">
        {/* Expandable Controls Bar (collapsed by default for clean training-first view) */}
        {(showControls || fetchError) && (
          <ControlsBar
            username={username}
            onUsernameChange={setUsername}
            months={months}
            onMonthsChange={setMonths}
            timeClass={timeClass}
            onTimeClassChange={setTimeClass}
            depth={depth}
            onDepthChange={setDepth}
            gameLimit={gameLimit}
            onGameLimitChange={setGameLimit}
            isFetching={isFetching}
            isAnalyzing={progress.isRunning}
            gamesCount={games.length}
            analyzedCount={summary.analyzedGames}
            cachedCount={Object.keys(analyzedMap).length}
            onFetchGames={() => void fetchGames()}
            onStartAnalysis={handleStartBatchAnalysis}
            onStopAnalysis={stopAnalysis}
            onLoadDemo={() => void handleLoadDemo()}
            onClearCache={() => void handleClearCache()}
          />
        )}

        {/* Fetch Error Alert */}
        {fetchError && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/35 bg-rose-950/30 px-4 py-3 text-sm text-rose-200">
            <div className="flex items-center gap-2.5">
              <AlertCircle className="h-5 w-5 shrink-0 text-rose-400" />
              <div>
                <p className="font-semibold">Não foi possível importar do Chess.com</p>
                <p className="text-xs text-rose-300/80">{fetchError}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleLoadDemo()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500/20 px-3 py-1.5 text-xs font-semibold text-amber-200 ring-1 ring-amber-500/40 hover:bg-amber-500/30"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Usar Partidas Demo Offline
            </button>
          </div>
        )}

        {/* Demo Mode Notice */}
        {fetchData?.isDemo && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-950/25 px-4 py-2 text-xs text-amber-200">
            <span className="flex items-center gap-2">
              <Trophy className="h-4 w-4 text-amber-400" />
              Modo Demonstração ativo ({games.length} partidas de exemplo para{" "}
              <strong>{fetchData.username}</strong>).
            </span>
          </div>
        )}

        {/* Live Stockfish Progress (only renders while running or on error) */}
        <AnalysisProgressBanner progress={progress} />

        {/* PRIMARY FOCUS RIGHT AT THE TOP: ChessRiddle Trainer */}
        <div ref={trainerSectionRef} className="scroll-mt-16">
          <ChessRiddleTrainer
            puzzles={allPuzzles}
            analyzedMap={analyzedMap}
            solvedIds={solvedIds}
            openingFilter={trainerOpeningFilter}
            onOpeningFilterChange={setTrainerOpeningFilter}
            selectedPuzzleId={selectedPuzzleId}
            onSelectPuzzleId={setSelectedPuzzleId}
            onPuzzleSolved={handleMarkPuzzleSolved}
            hasGames={games.length > 0}
            hasAnalyzedGames={summary.analyzedGames > 0}
            isAnalyzing={progress.isRunning}
            onStartAnalysis={handleStartBatchAnalysis}
          />
        </div>

        {/* EXPANDABLE ANALYSIS MODULES (collapsed by default for a super clean UI) */}
        <section className="space-y-2.5 pt-2">
          <div className="flex items-center justify-between px-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Análises & Estatísticas
            </span>
            <span className="font-mono-chess text-[11px] text-slate-500">
              {summary.analyzedGames}/{games.length} partidas analisadas
              {allPuzzles.length > 0 ? ` • ${solvedInCurrentPool}/${allPuzzles.length} resolvidos` : ""}
            </span>
          </div>

          {/* Accordion 1: Summary & Top 3 Weaknesses */}
          <div className="overflow-hidden rounded-2xl border border-slate-800/80 bg-[#101620]/85 transition hover:border-slate-700/80">
            <button
              type="button"
              onClick={() => setShowWeaknessesSection((v) => !v)}
              className="flex w-full flex-wrap items-center justify-between gap-2 px-4 py-3.5 text-left transition hover:bg-slate-800/30"
            >
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-500/15 text-rose-400 ring-1 ring-rose-500/30">
                  <Flame className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-100">
                    Resumo Geral & 3 Maiores Fraquezas
                  </div>
                  <div className="text-[11px] text-slate-400">
                    ACPL, precisão estimada, taxa de blunders e aberturas mais críticas
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {summary.analyzedGames > 0 && (
                  <div className="hidden items-center gap-1.5 font-mono-chess text-[11px] sm:flex">
                    <span className="rounded bg-slate-800 px-2 py-0.5 text-cyan-300">
                      ACPL {summary.overallAcpl}
                    </span>
                    <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-emerald-300">
                      {summary.overallAccuracy}% prec.
                    </span>
                  </div>
                )}
                <span className="inline-flex items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-900 px-2.5 py-1 text-xs font-medium text-slate-300">
                  {showWeaknessesSection ? "Recolher" : "Expandir"}
                  {showWeaknessesSection ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </span>
              </div>
            </button>

            {showWeaknessesSection && (
              <div className="space-y-4 border-t border-slate-800/80 bg-[#0b1017]/70 p-4">
                <SummaryCards
                  summary={summary}
                  solvedCount={solvedInCurrentPool}
                  onJumpToTrainer={scrollToTrainer}
                />
                <TopWeaknessesCard
                  weaknesses={topWeaknesses}
                  hasAnalyzedGames={summary.analyzedGames > 0}
                  onTrainOpening={handleTrainOpening}
                />
              </div>
            )}
          </div>

          {/* Accordion 2: Opening Dashboard (ECO) */}
          <div className="overflow-hidden rounded-2xl border border-slate-800/80 bg-[#101620]/85 transition hover:border-slate-700/80">
            <button
              type="button"
              onClick={() => setShowOpeningsSection((v) => !v)}
              className="flex w-full flex-wrap items-center justify-between gap-2 px-4 py-3.5 text-left transition hover:bg-slate-800/30"
            >
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
                  <BarChart3 className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-100">
                    Análise por Abertura (ECO)
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Gráficos e tabela interativa por Brancas e Pretas, W/D/L e erros/100 lances
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {openings.length > 0 && (
                  <span className="hidden rounded bg-slate-800 px-2 py-0.5 font-mono-chess text-[11px] text-slate-300 sm:inline">
                    {openings.length} aberturas
                  </span>
                )}
                <span className="inline-flex items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-900 px-2.5 py-1 text-xs font-medium text-slate-300">
                  {showOpeningsSection ? "Recolher" : "Expandir"}
                  {showOpeningsSection ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </span>
              </div>
            </button>

            {showOpeningsSection && (
              <div className="border-t border-slate-800/80 bg-[#0b1017]/70 p-4">
                <OpeningDashboard
                  openings={openings}
                  onTrainOpening={handleTrainOpening}
                />
              </div>
            )}
          </div>

          {/* Accordion 3: Games Explorer */}
          <div className="overflow-hidden rounded-2xl border border-slate-800/80 bg-[#101620]/85 transition hover:border-slate-700/80">
            <button
              type="button"
              onClick={() => setShowGamesSection((v) => !v)}
              className="flex w-full flex-wrap items-center justify-between gap-2 px-4 py-3.5 text-left transition hover:bg-slate-800/30"
            >
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-500/15 text-cyan-400 ring-1 ring-cyan-500/30">
                  <ListChecks className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-100">
                    Partidas Importadas & Curvas de Avaliação
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Explore partidas individuais, gráficos de vantagem e erros extraídos
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {games.length > 0 && (
                  <span className="hidden rounded bg-slate-800 px-2 py-0.5 font-mono-chess text-[11px] text-slate-300 sm:inline">
                    {games.length} partidas
                  </span>
                )}
                <span className="inline-flex items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-900 px-2.5 py-1 text-xs font-medium text-slate-300">
                  {showGamesSection ? "Recolher" : "Expandir"}
                  {showGamesSection ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </span>
              </div>
            </button>

            {showGamesSection && (
              <div className="border-t border-slate-800/80 bg-[#0b1017]/70 p-4">
                <GamesExplorer
                  games={games}
                  analyzedMap={analyzedMap}
                  isAnalyzing={progress.isRunning}
                  onAnalyzeSingleGame={handleAnalyzeSingleGame}
                  onOpenPuzzle={handleOpenPuzzle}
                />
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
