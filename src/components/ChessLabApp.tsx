"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Brain,
  BarChart3,
  LayoutDashboard,
  ListChecks,
  AlertCircle,
  Trophy,
  Sparkles,
  ExternalLink,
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

type ActiveView = "overview" | "openings" | "trainer" | "games";

export function ChessLabApp() {
  const [username, setUsername] = useState("rondann");
  const [months, setMonths] = useState<PeriodMonths>(3);
  const [timeClass, setTimeClass] = useState<TimeClassFilter>("all");
  const [depth, setDepth] = useState<number>(11);
  const [gameLimit, setGameLimit] = useState<number>(30);

  const [activeView, setActiveView] = useState<ActiveView>("overview");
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

  const handleTrainOpening = useCallback((openingFamily: string) => {
    setTrainerOpeningFilter(openingFamily);
    setSelectedPuzzleId(null);
    setActiveView("trainer");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const handleOpenPuzzle = useCallback((puzzle: TacticalPuzzle) => {
    setTrainerOpeningFilter("all");
    setSelectedPuzzleId(puzzle.id);
    setActiveView("trainer");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const handleJumpToTrainer = useCallback(() => {
    if (activeView === "overview" && trainerSectionRef.current) {
      trainerSectionRef.current.scrollIntoView({ behavior: "smooth" });
    } else {
      setActiveView("trainer");
    }
  }, [activeView]);

  const profile = fetchData?.profile;

  return (
    <div className="chess-grid-bg min-h-screen pb-16">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#090c11]/88 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          {/* Brand */}
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-cyan-500 text-lg font-black text-slate-950 shadow-lg shadow-emerald-500/20">
              ♞
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-extrabold tracking-tight text-white sm:text-lg">
                  Rondan ChessLab
                </h1>
                <span className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 font-mono-chess text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                  ChessRiddle Lab
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Análise Estatística ECO + Treino de Cálculo Profundo via Stockfish WASM
              </p>
            </div>
          </div>

          {/* Profile Ratings Pill */}
          {profile && (
            <div className="hidden items-center gap-3 rounded-xl border border-slate-800 bg-[#101620] px-3 py-1.5 md:flex">
              <div className="flex items-center gap-2">
                {profile.avatar ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={profile.avatar}
                    alt={profile.username}
                    className="h-7 w-7 rounded-lg object-cover ring-1 ring-slate-700"
                  />
                ) : (
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-800 text-xs font-bold text-emerald-300">
                    {profile.username.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="leading-tight">
                  <div className="flex items-center gap-1 text-xs font-bold text-slate-100">
                    {profile.username}
                    {profile.url && (
                      <a
                        href={profile.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-slate-500 hover:text-emerald-400"
                      >
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                  <span className="text-[10px] text-slate-400">
                    {fetchData?.isDemo ? "Dataset Demo Offline" : "Chess.com Live"}
                  </span>
                </div>
              </div>

              <div className="h-6 w-px bg-slate-800" />

              <div className="flex items-center gap-2.5 font-mono-chess text-[11px]">
                {profile.ratings.rapid && (
                  <span className="text-emerald-300" title="Rating Rapid">
                    R {profile.ratings.rapid}
                  </span>
                )}
                {profile.ratings.blitz && (
                  <span className="text-amber-300" title="Rating Blitz">
                    B {profile.ratings.blitz}
                  </span>
                )}
                {profile.ratings.bullet && (
                  <span className="text-rose-300" title="Rating Bullet">
                    Bu {profile.ratings.bullet}
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Navigation Tabs */}
          <nav className="flex items-center gap-1 rounded-xl border border-slate-800 bg-[#0d121b] p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setActiveView("overview")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 transition ${activeView === "overview"
                  ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40"
                  : "text-slate-400 hover:text-slate-200"
                }`}
            >
              <LayoutDashboard className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Visão Geral</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveView("openings")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 transition ${activeView === "openings"
                  ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40"
                  : "text-slate-400 hover:text-slate-200"
                }`}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Aberturas</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveView("trainer")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 transition ${activeView === "trainer"
                  ? "bg-cyan-500/20 text-cyan-200 ring-1 ring-cyan-500/40"
                  : "text-slate-400 hover:text-slate-200"
                }`}
            >
              <Brain className="h-3.5 w-3.5" />
              <span>Treino</span>
              {allPuzzles.length > 0 && (
                <span className="rounded bg-cyan-500/20 px-1.5 py-0.2 font-mono-chess text-[10px] text-cyan-200">
                  {allPuzzles.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveView("games")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 transition ${activeView === "games"
                  ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40"
                  : "text-slate-400 hover:text-slate-200"
                }`}
            >
              <ListChecks className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Partidas</span>
            </button>
          </nav>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="mx-auto max-w-7xl space-y-6 px-4 pt-6 sm:px-6">
        {/* Controls Bar */}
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
          <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-950/25 px-4 py-2.5 text-xs text-amber-200">
            <span className="flex items-center gap-2">
              <Trophy className="h-4 w-4 text-amber-400" />
              Modo Demonstração ativo ({games.length} partidas de exemplo para{" "}
              <strong>{fetchData.username}</strong>). Clique em{" "}
              <strong>Analisar com Stockfish</strong> para gerar estatísticas e puzzles reais via
              WASM.
            </span>
          </div>
        )}

        {/* Live Stockfish Progress */}
        <AnalysisProgressBanner progress={progress} />

        {/* Summary KPI Cards */}
        <SummaryCards
          summary={summary}
          solvedCount={solvedInCurrentPool}
          onJumpToTrainer={handleJumpToTrainer}
        />

        {/* Dynamic Views */}
        {activeView === "overview" && (
          <>
            <TopWeaknessesCard
              weaknesses={topWeaknesses}
              hasAnalyzedGames={summary.analyzedGames > 0}
              onTrainOpening={handleTrainOpening}
            />

            <div ref={trainerSectionRef}>
              <ChessRiddleTrainer
                puzzles={allPuzzles}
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

            <OpeningDashboard
              openings={openings}
              onTrainOpening={handleTrainOpening}
            />
          </>
        )}

        {activeView === "openings" && (
          <>
            <TopWeaknessesCard
              weaknesses={topWeaknesses}
              hasAnalyzedGames={summary.analyzedGames > 0}
              onTrainOpening={handleTrainOpening}
            />
            <OpeningDashboard
              openings={openings}
              onTrainOpening={handleTrainOpening}
            />
          </>
        )}

        {activeView === "trainer" && (
          <ChessRiddleTrainer
            puzzles={allPuzzles}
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
        )}

        {activeView === "games" && (
          <GamesExplorer
            games={games}
            analyzedMap={analyzedMap}
            isAnalyzing={progress.isRunning}
            onAnalyzeSingleGame={handleAnalyzeSingleGame}
            onOpenPuzzle={handleOpenPuzzle}
          />
        )}
      </main>
    </div>
  );
}
