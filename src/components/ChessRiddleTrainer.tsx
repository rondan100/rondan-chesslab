"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Chess, type Square } from "chess.js";
import { Chessboard } from "react-chessboard";
import type { Arrow, PieceDropHandlerArgs, SquareHandlerArgs } from "react-chessboard";
import {
  Brain,
  EyeOff,
  Eye,
  Lightbulb,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  XCircle,
  GitBranch,
  Cpu,
  ExternalLink,
  Sparkles,
  Calendar,
  Layers,
  Undo2,
  Compass,
  FlaskConical,
  BarChart2,
  Volume2,
  VolumeX,
  Filter,
  SkipBack,
  History,
} from "lucide-react";
import type { AnalyzedGame, PlayerColor, TacticalPuzzle } from "@/types/chess";
import { getSharedStockfishClient } from "@/lib/stockfish-client";
import {
  loadSoundPreference,
  playChessSound,
  playMoveSound,
  saveSoundPreference,
  type SoundMoveLike,
} from "@/lib/chess-sounds";
import { explainPrincipalVariation } from "@/lib/move-explainer";

interface ChessRiddleTrainerProps {
  puzzles: TacticalPuzzle[];
  analyzedMap: Record<string, AnalyzedGame>;
  solvedIds: string[];
  openingFilter: string;
  onOpeningFilterChange: (value: string) => void;
  selectedPuzzleId: string | null;
  onSelectPuzzleId: (id: string | null) => void;
  onPuzzleSolved: (puzzleId: string) => void;
  hasGames: boolean;
  hasAnalyzedGames: boolean;
  isAnalyzing: boolean;
  onStartAnalysis: () => void;
}

interface ExploreMove {
  fen: string;
  san: string;
  uci: string;
}

interface LiveExploreEval {
  whiteCp: number;
  mate: number | null;
  pvSan: string[];
  loading: boolean;
}

const WARMUP_PUZZLES: TacticalPuzzle[] = [
  {
    id: "warmup-italian-fried-liver",
    gameId: "warmup-game-1",
    gameUrl: "https://www.chess.com",
    endTime: Math.floor(Date.now() / 1000),
    timeClass: "rapid",
    eco: "C57",
    openingName: "Prévia #1 — Ataque Fried Liver (5 semi-lances)",
    openingFamily: "Abertura Italiana",
    userColor: "white",
    opponentUsername: "Treino Modelo",
    opponentRating: 1800,
    moveNumber: 6,
    ply: 11,
    fen: "r1bqkb1r/ppp2ppp/2n5/3np1N1/2B5/8/PPPP1PPP/RNBQK2R w KQkq - 0 6",
    blindfoldStartFen: "r1bqkb1r/ppp2ppp/2n2n2/3pp1N1/2B1P3/8/PPPP1PPP/RNBQK2R w KQkq - 0 5",
    hiddenMovesSan: ["exd5", "Nxd5"],
    hiddenMovesUci: ["e4d5", "f6d5"],
    userMistakeSan: "d3",
    userMistakeUci: "d2d3",
    cpLoss: 235,
    severity: "blunder",
    evalBeforeWhiteCp: 220,
    evalAfterMistakeWhiteCp: -15,
    evalBestWhiteCp: 220,
    mateIn: null,
    solutionUci: ["g5f7", "e8f7", "d1f3", "f7e6", "b1c3"],
    solutionSan: ["Nxf7", "Kxf7", "Qf3+", "Ke6", "Nc3"],
  },
  {
    id: "warmup-sicilian-knight-fork",
    gameId: "warmup-game-2",
    gameUrl: "https://www.chess.com",
    endTime: Math.floor(Date.now() / 1000) - 3600,
    timeClass: "blitz",
    eco: "B32",
    openingName: "Prévia #2 — Golpe Tático na Siciliana (3 semi-lances)",
    openingFamily: "Defesa Siciliana",
    userColor: "white",
    opponentUsername: "Treino Modelo",
    opponentRating: 1850,
    moveNumber: 11,
    ply: 21,
    fen: "r1b2rk1/1pQpqpp1/p1n2n1p/4p1B1/4P3/2N5/PPP2PPP/R3KB1R w KQ - 0 11",
    blindfoldStartFen: "r1b2rk1/1pQpqppp/p1n2n2/4p3/4P3/2N5/PPP2PPP/R1B1KB1R w KQ - 5 10",
    hiddenMovesSan: ["Bg5", "h6"],
    hiddenMovesUci: ["c1g5", "h7h6"],
    userMistakeSan: "Be3",
    userMistakeUci: "g5e3",
    cpLoss: 210,
    severity: "blunder",
    evalBeforeWhiteCp: 280,
    evalAfterMistakeWhiteCp: 70,
    evalBestWhiteCp: 280,
    mateIn: null,
    solutionUci: ["c3d5", "e7e6", "g5f6"],
    solutionSan: ["Nd5", "Qe6", "Bxf6"],
  },
  {
    id: "warmup-carokann-tactic",
    gameId: "warmup-game-3",
    gameUrl: "https://www.chess.com",
    endTime: Math.floor(Date.now() / 1000) - 7200,
    timeClass: "rapid",
    eco: "B12",
    openingName: "Prévia #3 — Desvio Tático na Caro-Kann (3 semi-lances)",
    openingFamily: "Defesa Caro-Kann",
    userColor: "black",
    opponentUsername: "Treino Modelo",
    opponentRating: 1780,
    moveNumber: 15,
    ply: 30,
    fen: "r4rk1/pp2bppp/1q2p3/3pPn2/1n1P4/1NR1BN2/PP1Q1PPP/R5K1 b - - 10 15",
    blindfoldStartFen: "r3k2r/pp2bppp/1q2p3/3pPn2/1n1P4/1N2BN2/PP1Q1PPP/R1R3K1 b kq - 8 14",
    hiddenMovesSan: ["O-O", "Rc3"],
    hiddenMovesUci: ["e8g8", "c1c3"],
    userMistakeSan: "Rfc8",
    userMistakeUci: "f8c8",
    cpLoss: 190,
    severity: "mistake",
    evalBeforeWhiteCp: -260,
    evalAfterMistakeWhiteCp: -70,
    evalBestWhiteCp: -260,
    mateIn: null,
    solutionUci: ["b4a2", "a1a2", "b6b3"],
    solutionSan: ["Nxa2", "Rxa2", "Qxb3"],
  },
  {
    id: "warmup-queens-gambit-trap",
    gameId: "warmup-game-4",
    gameUrl: "https://www.chess.com",
    endTime: Math.floor(Date.now() / 1000) - 10800,
    timeClass: "rapid",
    eco: "D31",
    openingName: "Prévia #4 — Armadilha do Gambito da Dama (5 semi-lances)",
    openingFamily: "Gambito da Dama",
    userColor: "white",
    opponentUsername: "Treino Modelo",
    opponentRating: 1820,
    moveNumber: 7,
    ply: 13,
    fen: "r1bqkb1r/pppn1ppp/8/3n2B1/3P4/8/PP2PPPP/R2QKBNR w KQkq - 0 7",
    blindfoldStartFen: "r1bqkb1r/pppn1ppp/5n2/3p2B1/3P4/2N5/PP2PPPP/R2QKBNR w KQkq - 0 6",
    hiddenMovesSan: ["Nxd5", "Nxd5"],
    hiddenMovesUci: ["c3d5", "f6d5"],
    userMistakeSan: "e4",
    userMistakeUci: "e2e4",
    cpLoss: 240,
    severity: "blunder",
    evalBeforeWhiteCp: 160,
    evalAfterMistakeWhiteCp: -80,
    evalBestWhiteCp: 160,
    mateIn: null,
    solutionUci: ["g5d8", "f8b4", "d1d2", "b4d2", "e1d2"],
    solutionSan: ["Bxd8", "Bb4+", "Qd2", "Bxd2+", "Kxd2"],
  },
  {
    id: "warmup-benoni-central-break",
    gameId: "warmup-game-5",
    gameUrl: "https://www.chess.com",
    endTime: Math.floor(Date.now() / 1000) - 14400,
    timeClass: "blitz",
    eco: "A65",
    openingName: "Prévia #5 — Golpe Tático na Defesa Benoni (5 semi-lances)",
    openingFamily: "Defesa Benoni",
    userColor: "black",
    opponentUsername: "Treino Modelo",
    opponentRating: 1900,
    moveNumber: 13,
    ply: 26,
    fen: "rnb1r1k1/pp3pbp/1q4p1/2pPP1B1/6n1/2N2N2/PP2B1PP/R2Q1RK1 b - - 4 13",
    blindfoldStartFen: "rnbqr1k1/pp3pbp/6p1/2pPP1B1/6n1/2N2N2/PP2B1PP/R2QK2R b KQ - 2 12",
    hiddenMovesSan: ["Qb6", "O-O"],
    hiddenMovesUci: ["d8b6", "e1g1"],
    userMistakeSan: "Nxe5",
    userMistakeUci: "g4e5",
    cpLoss: 310,
    severity: "blunder",
    evalBeforeWhiteCp: -340,
    evalAfterMistakeWhiteCp: -30,
    evalBestWhiteCp: -340,
    mateIn: null,
    solutionUci: ["c5c4", "g1h1", "g4f2", "f1f2", "b6f2"],
    solutionSan: ["c4+", "Kh1", "Nf2+", "Rxf2", "Qxf2"],
  },
];

type TrainerStatus = "playing" | "engine_thinking" | "solved" | "revealed";

function formatEval(cp: number, mateIn?: number | null): string {
  if (mateIn !== null && mateIn !== undefined) {
    if (mateIn === 0) return cp >= 0 ? "1-0" : "0-1";
    return `${mateIn > 0 ? "+" : "-"}M${Math.abs(Math.round(mateIn))}`;
  }
  const pawns = cp / 100;
  return `${pawns >= 0 ? "+" : ""}${pawns.toFixed(1)}`;
}

function formatPuzzleDate(unixSec: number): string {
  if (!unixSec) return "—";
  try {
    return new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }).format(new Date(unixSec * 1000));
  } catch {
    return "—";
  }
}

function evalToWhitePercent(cp: number): number {
  const clamped = Math.max(-1000, Math.min(1000, cp));
  const pct = 50 + 45 * Math.tanh(clamped / 380);
  return Math.max(5, Math.min(95, pct));
}

function uciListToSanPreview(fen: string, uciList: string[], maxPlies = 4): string[] {
  const b = new Chess(fen);
  const out: string[] = [];
  for (const uci of uciList.slice(0, maxPlies)) {
    if (uci.length < 4) break;
    try {
      const m = b.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci.length > 4 ? uci[4] : undefined,
      });
      if (!m) break;
      out.push(m.san);
    } catch {
      break;
    }
  }
  return out;
}

export function ChessRiddleTrainer({
  puzzles,
  analyzedMap,
  solvedIds,
  openingFilter,
  onOpeningFilterChange,
  selectedPuzzleId,
  onSelectPuzzleId,
  onPuzzleSolved,
  hasGames,
  hasAnalyzedGames,
  isAnalyzing,
  onStartAnalysis,
}: ChessRiddleTrainerProps) {
  const [severityFilter, setSeverityFilter] = useState<"all" | "blunder" | "mistake">("all");
  const [colorFilter, setColorFilter] = useState<"all" | PlayerColor>("all");
  const [hideSolved, setHideSolved] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

  // Blindfold & display toggles
  const [blindfoldHideRecent, setBlindfoldHideRecent] = useState(false);
  const [blindfoldFreezeBoard, setBlindfoldFreezeBoard] = useState(false);
  const [blindfoldRevealedBoard, setBlindfoldRevealedBoard] = useState(false);
  const [showEvalBar, setShowEvalBar] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);

  useEffect(() => {
    setSoundEnabled(loadSoundPreference());
  }, []);

  const toggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      saveSoundPreference(next);
      if (next) {
        playChessSound("move", true);
      }
      return next;
    });
  }, []);

  // Active puzzle interaction state
  const [currentIndex, setCurrentIndex] = useState(0);
  const [stepIndex, setStepIndex] = useState(0);
  const [virtualFen, setVirtualFen] = useState<string>(WARMUP_PUZZLES[0].fen);
  const [status, setStatus] = useState<TrainerStatus>("playing");
  const [feedback, setFeedback] = useState<{
    tone: "neutral" | "success" | "error" | "warning";
    text: string;
  }>({
    tone: "neutral",
    text: "Encontre a linha principal completa (3 a 5 semi-lances) contra as respostas do Stockfish.",
  });
  const [wrongAttempts, setWrongAttempts] = useState(0);
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2>(0);
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [playedHistoryUci, setPlayedHistoryUci] = useState<string[]>([]);
  const [replayPly, setReplayPly] = useState<number | null>(null);
  const [pinnedSolvedId, setPinnedSolvedId] = useState<string | null>(null);

  // Free exploration state (enabled once puzzle is solved or revealed)
  const [exploreBaseFen, setExploreBaseFen] = useState<string | null>(null);
  const [exploreHistory, setExploreHistory] = useState<ExploreMove[]>([]);
  const [liveEval, setLiveEval] = useState<LiveExploreEval | null>(null);

  const engineReplyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const exploreEvalAbortRef = useRef<AbortController | null>(null);

  const isFinished = status === "solved" || status === "revealed";

  const isWarmup = puzzles.length === 0;
  const sourcePuzzles = useMemo(
    () => (puzzles.length > 0 ? puzzles : WARMUP_PUZZLES),
    [puzzles]
  );

  // Unique opening families present in current pool (real or warmup preview)
  const openingFamilies = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of sourcePuzzles) {
      map.set(p.openingFamily, (map.get(p.openingFamily) ?? 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [sourcePuzzles]);

  // Filtered puzzle pool
  const filteredPuzzles = useMemo(() => {
    return sourcePuzzles.filter((p) => {
      if (openingFilter !== "all" && p.openingFamily !== openingFilter) return false;
      if (severityFilter !== "all" && p.severity !== severityFilter) return false;
      if (colorFilter !== "all" && p.userColor !== colorFilter) return false;
      if (hideSolved && solvedIds.includes(p.id) && p.id !== pinnedSolvedId) return false;
      return true;
    });
  }, [sourcePuzzles, openingFilter, severityFilter, colorFilter, hideSolved, solvedIds, pinnedSolvedId]);

  const distinctGamesCount = useMemo(() => {
    return new Set(filteredPuzzles.map((p) => p.gameId)).size;
  }, [filteredPuzzles]);

  const activePuzzle: TacticalPuzzle | null =
    filteredPuzzles[currentIndex] ?? filteredPuzzles[0] ?? null;

  // Sync external selectedPuzzleId if requested (e.g. clicked from GamesExplorer)
  useEffect(() => {
    if (!selectedPuzzleId || filteredPuzzles.length === 0) return;
    const foundIdx = filteredPuzzles.findIndex((p) => p.id === selectedPuzzleId);
    if (foundIdx !== -1) {
      setCurrentIndex(foundIdx);
    }
  }, [selectedPuzzleId, filteredPuzzles]);

  // Clamp currentIndex when filters narrow down the list
  useEffect(() => {
    if (filteredPuzzles.length > 0 && currentIndex >= filteredPuzzles.length) {
      setCurrentIndex(0);
    }
  }, [filteredPuzzles.length, currentIndex]);

  const clearExploreState = useCallback(() => {
    exploreEvalAbortRef.current?.abort();
    exploreEvalAbortRef.current = null;
    setExploreBaseFen(null);
    setExploreHistory([]);
    setLiveEval(null);
    setSelectedSquare(null);
  }, []);

  const resetPuzzleState = useCallback(
    (puzzle: TacticalPuzzle | null) => {
      if (engineReplyTimerRef.current) {
        clearTimeout(engineReplyTimerRef.current);
        engineReplyTimerRef.current = null;
      }
      clearExploreState();
      if (!puzzle) return;
      setStepIndex(0);
      setVirtualFen(puzzle.fen);
      setStatus("playing");
      setWrongAttempts(0);
      setHintLevel(0);
      setSelectedSquare(null);
      setPlayedHistoryUci([]);
      setReplayPly(null);
      setBlindfoldRevealedBoard(false);
      setFeedback({
        tone: "neutral",
        text: `Calcule a linha completa (${puzzle.solutionUci.length} semi-lances). Na partida você jogou ${puzzle.userMistakeSan} (${formatEval(puzzle.evalBeforeWhiteCp)} → ${formatEval(puzzle.evalAfterMistakeWhiteCp)}).`,
      });
    },
    [clearExploreState]
  );

  useEffect(() => {
    resetPuzzleState(activePuzzle);
    return () => {
      if (engineReplyTimerRef.current) {
        clearTimeout(engineReplyTimerRef.current);
      }
      exploreEvalAbortRef.current?.abort();
    };
  }, [activePuzzle, resetPuzzleState]);

  const totalUserMovesRequired = activePuzzle
    ? Math.ceil(activePuzzle.solutionUci.length / 2)
    : 0;
  const userMovesCompleted = Math.ceil(stepIndex / 2);

  const isBlindfoldActive =
    (blindfoldHideRecent || blindfoldFreezeBoard) &&
    !blindfoldRevealedBoard &&
    !isFinished;

  // Determine which FEN is visually shown on the board
  const displayedFen = useMemo(() => {
    if (!activePuzzle) return "start";

    if (isFinished) {
      if (exploreHistory.length > 0) {
        return exploreHistory[exploreHistory.length - 1].fen;
      }
      if (exploreBaseFen) {
        return exploreBaseFen;
      }
      if (replayPly !== null) {
        const board = new Chess(activePuzzle.fen);
        for (let i = 0; i < replayPly && i < activePuzzle.solutionUci.length; i++) {
          const uci = activePuzzle.solutionUci[i];
          try {
            board.move({
              from: uci.slice(0, 2),
              to: uci.slice(2, 4),
              promotion: uci.length > 4 ? uci[4] : undefined,
            });
          } catch {
            break;
          }
        }
        return board.fen();
      }
    }

    if (isBlindfoldActive) {
      if (blindfoldHideRecent && activePuzzle.hiddenMovesSan.length > 0) {
        return activePuzzle.blindfoldStartFen;
      }
      if (blindfoldFreezeBoard) {
        return activePuzzle.fen;
      }
    }

    return virtualFen;
  }, [
    activePuzzle,
    isFinished,
    exploreHistory,
    exploreBaseFen,
    replayPly,
    isBlindfoldActive,
    blindfoldHideRecent,
    blindfoldFreezeBoard,
    virtualFen,
  ]);

  const currentTurnSide: PlayerColor = useMemo(() => {
    const parts = displayedFen.split(" ");
    return parts[1] === "b" ? "black" : "white";
  }, [displayedFen]);

  // Run lightweight live Stockfish evaluation during Free Exploration (when batch analysis isn't running)
  const triggerExploreEval = useCallback(
    (targetFen: string) => {
      exploreEvalAbortRef.current?.abort();
      if (isAnalyzing) {
        setLiveEval(null);
        return;
      }

      const checkBoard = new Chess(targetFen);
      if (checkBoard.isCheckmate()) {
        const winnerIsWhite = checkBoard.turn() === "b";
        setLiveEval({
          whiteCp: winnerIsWhite ? 1000 : -1000,
          mate: winnerIsWhite ? 0 : -0,
          pvSan: ["Xeque-mate"],
          loading: false,
        });
        return;
      }
      if (checkBoard.isDraw() || checkBoard.isStalemate()) {
        setLiveEval({
          whiteCp: 0,
          mate: null,
          pvSan: ["Empate"],
          loading: false,
        });
        return;
      }

      const controller = new AbortController();
      exploreEvalAbortRef.current = controller;
      setLiveEval((prev) => ({
        whiteCp: prev?.whiteCp ?? 0,
        mate: prev?.mate ?? null,
        pvSan: prev?.pvSan ?? [],
        loading: true,
      }));

      const sideToMoveIsWhite = checkBoard.turn() === "w";
      const engine = getSharedStockfishClient();

      void engine
        .evaluatePosition(targetFen, 11, controller.signal)
        .then((res) => {
          if (controller.signal.aborted) return;
          const whiteCp = sideToMoveIsWhite ? res.scoreCp : -res.scoreCp;
          const whiteMate =
            res.mate !== null ? (sideToMoveIsWhite ? res.mate : -res.mate) : null;
          const pvSan = uciListToSanPreview(
            targetFen,
            res.pvUci.length > 0 ? res.pvUci : res.bestMoveUci ? [res.bestMoveUci] : [],
            4
          );
          setLiveEval({
            whiteCp,
            mate: whiteMate,
            pvSan,
            loading: false,
          });
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            setLiveEval(null);
          }
        });
    },
    [isAnalyzing]
  );

  // Free exploration move handler (active when puzzle is solved or revealed)
  const makeExploreMove = useCallback(
    (moveArg: { from: string; to: string; promotion?: string } | string): boolean => {
      if (!activePuzzle || !isFinished) return false;
      const currentFen = displayedFen;
      const board = new Chess(currentFen);
      let moved = null;
      try {
        if (typeof moveArg === "string") {
          moved = board.move(moveArg);
        } else {
          moved = board.move({
            from: moveArg.from,
            to: moveArg.to,
            promotion: moveArg.promotion ?? "q",
          });
        }
      } catch {
        return false;
      }
      if (!moved) return false;

      const nextFen = board.fen();
      const uci = `${moved.from}${moved.to}${moved.promotion ?? ""}`;
      if (!exploreBaseFen) {
        setExploreBaseFen(currentFen);
      }
      setExploreHistory((prev) => [...prev, { fen: nextFen, san: moved.san, uci }]);
      setSelectedSquare(null);
      playMoveSound(moved, soundEnabled);
      triggerExploreEval(nextFen);
      return true;
    },
    [activePuzzle, isFinished, displayedFen, exploreBaseFen, soundEnabled, triggerExploreEval]
  );

  const handleUndoExploreMove = useCallback(() => {
    setExploreHistory((prev) => {
      if (prev.length === 0) return prev;
      playChessSound("move", soundEnabled);
      const next = prev.slice(0, -1);
      if (next.length > 0) {
        triggerExploreEval(next[next.length - 1].fen);
      } else if (exploreBaseFen) {
        triggerExploreEval(exploreBaseFen);
      } else {
        setLiveEval(null);
      }
      return next;
    });
    setSelectedSquare(null);
  }, [exploreBaseFen, soundEnabled, triggerExploreEval]);

  const handleTestRealMistake = useCallback(() => {
    if (!activePuzzle || !isFinished) return;
    const board = new Chess(activePuzzle.fen);
    const uci = activePuzzle.userMistakeUci;
    if (!uci || uci.length < 4) return;
    try {
      const moved = board.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci.length > 4 ? uci[4] : undefined,
      });
      if (!moved) return;
      const nextFen = board.fen();
      setReplayPly(0);
      setExploreBaseFen(activePuzzle.fen);
      setExploreHistory([{ fen: nextFen, san: moved.san, uci }]);
      setSelectedSquare(null);
      playMoveSound(moved, soundEnabled);
      triggerExploreEval(nextFen);
      setFeedback({
        tone: "warning",
        text: `Explorando seu lance da partida (${moved.san}). Veja a avaliação do Stockfish e mova as peças livremente para testar a refutação!`,
      });
    } catch {
      // ignore invalid
    }
  }, [activePuzzle, isFinished, soundEnabled, triggerExploreEval]);

  const handleSelectTreeNode = useCallback(
    (ply: number) => {
      clearExploreState();
      setReplayPly(ply);
      playChessSound("move", soundEnabled);
    },
    [clearExploreState, soundEnabled]
  );

  // Actual moves played in the official Chess.com game starting from the critical position
  const officialLineMoves = useMemo(() => {
    if (!activePuzzle) return [];
    const officialGame = analyzedMap[activePuzzle.gameId];
    if (officialGame?.moves?.length) {
      const startIdx = officialGame.moves.findIndex((m) => m.ply === activePuzzle.ply);
      const safeStart = startIdx >= 0 ? startIdx : Math.max(0, activePuzzle.ply - 1);
      const slice = officialGame.moves.slice(safeStart, safeStart + 6);
      if (slice.length > 0) {
        return slice.map((m) => ({
          ply: m.ply,
          moveNumber: m.moveNumber,
          side: m.side,
          san: m.san,
          uci: m.uci,
          fenAfter: m.fenAfter,
        }));
      }
    }

    // Fallback (e.g., warmup preview puzzles): compute FEN after the single mistake move
    const board = new Chess(activePuzzle.fen);
    const uci = activePuzzle.userMistakeUci;
    if (uci && uci.length >= 4) {
      try {
        const moved = board.move({
          from: uci.slice(0, 2),
          to: uci.slice(2, 4),
          promotion: uci.length > 4 ? uci[4] : undefined,
        });
        if (moved) {
          return [
            {
              ply: activePuzzle.ply,
              moveNumber: activePuzzle.moveNumber,
              side: activePuzzle.userColor,
              san: moved.san,
              uci,
              fenAfter: board.fen(),
            },
          ];
        }
      } catch {
        // ignore invalid
      }
    }
    return [];
  }, [activePuzzle, analyzedMap]);

  // Holistic Level-1 tactical & positional analysis connecting every move to the global solution
  const explainedSolution = useMemo(() => {
    if (!activePuzzle) return null;
    const officialGame = analyzedMap[activePuzzle.gameId];
    let mistakeRefutationUci: string[] | undefined;
    if (officialGame?.moves?.length) {
      const mistakeIdx = officialGame.moves.findIndex((m) => m.ply === activePuzzle.ply);
      const refMove = mistakeIdx >= 0 ? officialGame.moves[mistakeIdx + 1] : undefined;
      if (refMove?.pvUci?.length) {
        mistakeRefutationUci = refMove.pvUci;
      }
    }

    return explainPrincipalVariation({
      fen: activePuzzle.fen,
      solutionUci: activePuzzle.solutionUci,
      startMoveNumber: activePuzzle.moveNumber,
      userColor: activePuzzle.userColor,
      userMistakeSan: activePuzzle.userMistakeSan,
      userMistakeUci: activePuzzle.userMistakeUci,
      mistakeRefutationUci,
      evalBeforeWhiteCp: activePuzzle.evalBeforeWhiteCp,
      evalAfterMistakeWhiteCp: activePuzzle.evalAfterMistakeWhiteCp,
      evalBestWhiteCp: activePuzzle.evalBestWhiteCp,
      mateIn: activePuzzle.mateIn,
    });
  }, [activePuzzle, analyzedMap]);

  const explainedPv = explainedSolution?.steps ?? [];

  // Leave board completely free at the starting position of the puzzle (after finishing)
  const handleFreeFromStart = useCallback(() => {
    if (!activePuzzle || !isFinished) return;
    clearExploreState();
    setReplayPly(0);
    playChessSound("move", soundEnabled);
    setFeedback({
      tone: "neutral",
      text: "Tabuleiro livre na posição inicial! Mova qualquer peça para testar suas ideias ou compare com a partida oficial.",
    });
  }, [activePuzzle, isFinished, clearExploreState, soundEnabled]);

  // Jump directly to any ply of what was actually played in the official game (still free to branch!)
  const handleSelectOfficialPly = useCallback(
    (endIdx: number) => {
      if (!activePuzzle || !isFinished || officialLineMoves.length === 0) return;
      const slice = officialLineMoves.slice(0, endIdx + 1);
      if (slice.length === 0) return;
      const history: ExploreMove[] = slice.map((m) => ({
        fen: m.fenAfter,
        san: m.san,
        uci: m.uci,
      }));
      const last = slice[slice.length - 1];
      setReplayPly(0);
      setExploreBaseFen(activePuzzle.fen);
      setExploreHistory(history);
      setSelectedSquare(null);
      playMoveSound({ san: last.san }, soundEnabled);
      triggerExploreEval(last.fenAfter);
      setFeedback({
        tone: "warning",
        text: `Partida oficial até ${last.moveNumber}${last.side === "white" ? "." : "..."} ${last.san}. Tabuleiro livre para testar desvios a partir daqui!`,
      });
    },
    [activePuzzle, isFinished, officialLineMoves, soundEnabled, triggerExploreEval]
  );

  const applyExpectedMoveAndReply = useCallback(
    (
      puzzle: TacticalPuzzle,
      currentStep: number,
      currentBoard: Chess,
      userMove: SoundMoveLike
    ) => {
      const uci = puzzle.solutionUci[currentStep];
      const nextStep = currentStep + 1;
      const newFenAfterUser = currentBoard.fen();
      setVirtualFen(newFenAfterUser);
      setPlayedHistoryUci((prev) => [...prev, uci]);
      setSelectedSquare(null);
      setHintLevel(0);
      playMoveSound(userMove, soundEnabled);

      if (nextStep >= puzzle.solutionUci.length) {
        setStepIndex(nextStep);
        setStatus("solved");
        setBlindfoldRevealedBoard(true);
        setReplayPly(puzzle.solutionUci.length);
        setFeedback({
          tone: "success",
          text: `Linha completa calculada com precisão! (${puzzle.solutionSan.join(" ")}) — Tabuleiro liberado para exploração livre.`,
        });
        setTimeout(() => playChessSound("solved", soundEnabled), 140);
        if (!puzzle.id.startsWith("warmup-")) {
          setPinnedSolvedId(puzzle.id);
          onPuzzleSolved(puzzle.id);
        }
        return;
      }

      // Engine's automatic reply
      const engineReplyUci = puzzle.solutionUci[nextStep];
      const engineReplySan = puzzle.solutionSan[nextStep];
      setStepIndex(nextStep);
      setStatus("engine_thinking");
      setFeedback({
        tone: "success",
        text: `Correto (${puzzle.solutionSan[currentStep]})! Stockfish responde ${engineReplySan}...`,
      });

      engineReplyTimerRef.current = setTimeout(() => {
        const replyBoard = new Chess(newFenAfterUser);
        let replyMoved: SoundMoveLike | null = null;
        try {
          replyMoved = replyBoard.move({
            from: engineReplyUci.slice(0, 2),
            to: engineReplyUci.slice(2, 4),
            promotion: engineReplyUci.length > 4 ? engineReplyUci[4] : undefined,
          });
        } catch {
          // safety fallback
        }
        playMoveSound(replyMoved ?? { san: engineReplySan }, soundEnabled);

        const stepAfterEngine = nextStep + 1;
        setVirtualFen(replyBoard.fen());
        setPlayedHistoryUci((prev) => [...prev, engineReplyUci]);
        setStepIndex(stepAfterEngine);

        if (stepAfterEngine >= puzzle.solutionUci.length) {
          setStatus("solved");
          setBlindfoldRevealedBoard(true);
          setReplayPly(puzzle.solutionUci.length);
          setFeedback({
            tone: "success",
            text: `Variante completa! (${puzzle.solutionSan.join(" ")}) — Tabuleiro liberado para você testar linhas alternativas.`,
          });
          setTimeout(() => playChessSound("solved", soundEnabled), 150);
          if (!puzzle.id.startsWith("warmup-")) {
            setPinnedSolvedId(puzzle.id);
            onPuzzleSolved(puzzle.id);
          }
        } else {
          setStatus("playing");
          setFeedback({
            tone: "neutral",
            text: `Stockfish jogou ${engineReplySan}. Continue calculando o próximo lance da variante!`,
          });
        }
      }, 420);
    },
    [onPuzzleSolved, soundEnabled]
  );

  const attemptUserMoveByCoords = useCallback(
    (from: string, to: string): boolean => {
      if (!activePuzzle) return false;

      // Once puzzle is finished, allow free exploration moves for both sides!
      if (isFinished) {
        return makeExploreMove({ from, to });
      }

      if (status !== "playing") return false;

      const expectedUci = activePuzzle.solutionUci[stepIndex];
      if (!expectedUci) return false;

      const board = new Chess(virtualFen);
      const expectedPromo = expectedUci.length > 4 ? expectedUci[4] : "q";

      let moved = null;
      try {
        moved = board.move({ from, to, promotion: expectedPromo });
      } catch {
        return false;
      }
      if (!moved) return false;

      const attemptedUci = `${moved.from}${moved.to}${moved.promotion ?? ""}`;

      if (attemptedUci === expectedUci) {
        applyExpectedMoveAndReply(activePuzzle, stepIndex, board, moved);
        return true;
      }

      playChessSound("wrong", soundEnabled);

      if (stepIndex === 0 && attemptedUci === activePuzzle.userMistakeUci) {
        setWrongAttempts((n) => n + 1);
        setFeedback({
          tone: "warning",
          text: `Atenção! ${moved.san} foi exatamente o ${activePuzzle.severity} que você jogou na partida (${formatEval(activePuzzle.evalBeforeWhiteCp)} → ${formatEval(activePuzzle.evalAfterMistakeWhiteCp)}). Recalcule!`,
        });
        return false;
      }

      setWrongAttempts((n) => n + 1);
      setFeedback({
        tone: "error",
        text: `${moved.san} não é a continuação crítica. Verifique táticas forçadas, cheques e capturas.`,
      });
      return false;
    },
    [
      activePuzzle,
      isFinished,
      makeExploreMove,
      status,
      stepIndex,
      virtualFen,
      applyExpectedMoveAndReply,
      soundEnabled,
    ]
  );

  const handlePieceDrop = useCallback(
    ({ sourceSquare, targetSquare }: PieceDropHandlerArgs): boolean => {
      if (!targetSquare || sourceSquare === targetSquare) return false;
      return attemptUserMoveByCoords(sourceSquare, targetSquare);
    },
    [attemptUserMoveByCoords]
  );

  const handleSquareClick = useCallback(
    ({ square }: SquareHandlerArgs) => {
      if (!activePuzzle) return;
      if (status === "engine_thinking") return;

      if (selectedSquare && selectedSquare !== square) {
        const ok = attemptUserMoveByCoords(selectedSquare, square);
        if (ok) {
          setSelectedSquare(null);
          return;
        }
      }

      const activeFen = isFinished ? displayedFen : virtualFen;
      const board = new Chess(activeFen);
      const legal = board.moves({ square: square as Square, verbose: true });
      if (legal.length > 0) {
        setSelectedSquare(square);
      } else if (!isFinished && isBlindfoldActive) {
        setSelectedSquare(selectedSquare === square ? null : square);
      } else {
        setSelectedSquare(null);
      }
    },
    [
      activePuzzle,
      status,
      selectedSquare,
      attemptUserMoveByCoords,
      isFinished,
      displayedFen,
      virtualFen,
      isBlindfoldActive,
    ]
  );

  const handleRevealSolution = () => {
    if (!activePuzzle) return;
    if (engineReplyTimerRef.current) clearTimeout(engineReplyTimerRef.current);
    clearExploreState();
    setStatus("revealed");
    setBlindfoldRevealedBoard(true);
    setStepIndex(activePuzzle.solutionUci.length);
    setReplayPly(activePuzzle.solutionUci.length);
    setFeedback({
      tone: "warning",
      text: `Solução revelada: ${activePuzzle.solutionSan.join(" ")}. O tabuleiro agora está livre para movimentar e analisar variações.`,
    });
  };

  // Visual square highlights & arrows
  const { customSquareStyles, customArrows } = useMemo(() => {
    const styles: Record<string, React.CSSProperties> = {};
    const arrows: Arrow[] = [];

    if (!activePuzzle) return { customSquareStyles: styles, customArrows: arrows };

    // Highlight last move in Free Exploration Mode, PV step replay, or active solving
    if (isFinished && exploreHistory.length > 0) {
      const last = exploreHistory[exploreHistory.length - 1].uci;
      styles[last.slice(0, 2)] = { backgroundColor: "rgba(139, 92, 246, 0.32)" };
      styles[last.slice(2, 4)] = { backgroundColor: "rgba(139, 92, 246, 0.48)" };
    } else if (isFinished && replayPly !== null && replayPly > 0) {
      const uci = activePuzzle.solutionUci[replayPly - 1];
      if (uci && uci.length >= 4) {
        styles[uci.slice(0, 2)] = { backgroundColor: "rgba(16, 185, 129, 0.28)" };
        styles[uci.slice(2, 4)] = { backgroundColor: "rgba(16, 185, 129, 0.45)" };
      }
    } else if (!isBlindfoldActive && playedHistoryUci.length > 0 && replayPly === null) {
      const last = playedHistoryUci[playedHistoryUci.length - 1];
      styles[last.slice(0, 2)] = { backgroundColor: "rgba(6, 182, 212, 0.28)" };
      styles[last.slice(2, 4)] = { backgroundColor: "rgba(6, 182, 212, 0.42)" };
    }

    // Selected square + legal move dots (works both while playing and in Free Exploration!)
    if (selectedSquare && status !== "engine_thinking") {
      styles[selectedSquare] = {
        backgroundColor: isFinished
          ? "rgba(139, 92, 246, 0.48)"
          : "rgba(16, 185, 129, 0.45)",
      };
      if (isFinished || !isBlindfoldActive) {
        const board = new Chess(isFinished ? displayedFen : virtualFen);
        const moves = board.moves({ square: selectedSquare as Square, verbose: true });
        for (const m of moves) {
          styles[m.to] = {
            background: m.captured
              ? "radial-gradient(circle, transparent 58%, rgba(16, 185, 129, 0.65) 58%)"
              : "radial-gradient(circle, rgba(16, 185, 129, 0.55) 22%, transparent 24%)",
          };
        }
      }
    }

    // Hint level 1/2 during active puzzle solving
    if (status === "playing" && hintLevel > 0) {
      const nextUci = activePuzzle.solutionUci[stepIndex];
      if (nextUci) {
        const from = nextUci.slice(0, 2);
        const to = nextUci.slice(2, 4);
        styles[from] = {
          backgroundColor: "rgba(245, 158, 11, 0.55)",
          boxShadow: "inset 0 0 0 2px rgba(251, 191, 36, 0.9)",
        };
        if (hintLevel === 2) {
          arrows.push({
            startSquare: from,
            endSquare: to,
            color: "rgba(16, 185, 129, 0.85)",
          });
        }
      }
    }

    // At ply 0 (before free-explore branching), show Mistake (red) vs Best (emerald)
    if (isFinished && replayPly === 0 && exploreHistory.length === 0) {
      if (activePuzzle.userMistakeUci.length >= 4) {
        arrows.push({
          startSquare: activePuzzle.userMistakeUci.slice(0, 2),
          endSquare: activePuzzle.userMistakeUci.slice(2, 4),
          color: "rgba(244, 63, 94, 0.82)",
        });
      }
      if (activePuzzle.solutionUci[0]?.length >= 4) {
        arrows.push({
          startSquare: activePuzzle.solutionUci[0].slice(0, 2),
          endSquare: activePuzzle.solutionUci[0].slice(2, 4),
          color: "rgba(16, 185, 129, 0.9)",
        });
      }
    }

    return { customSquareStyles: styles, customArrows: arrows };
  }, [
    activePuzzle,
    isFinished,
    exploreHistory,
    isBlindfoldActive,
    playedHistoryUci,
    replayPly,
    selectedSquare,
    status,
    displayedFen,
    virtualFen,
    hintLevel,
    stepIndex,
  ]);

  const evalWhiteCp =
    isFinished && liveEval
      ? liveEval.whiteCp
      : activePuzzle
      ? activePuzzle.evalBestWhiteCp
      : 0;
  const evalMate = isFinished && liveEval ? liveEval.mate : activePuzzle?.mateIn ?? null;
  const whiteBarPct = evalToWhitePercent(evalWhiteCp);

  /**
   * Smart navigation: always jumps to a puzzle from a DIFFERENT game when available
   * (prioritizing unsolved challenges from another game first).
   */
  const goToDifferentGame = useCallback(
    (direction: 1 | -1) => {
      if (filteredPuzzles.length <= 1) return;
      const total = filteredPuzzles.length;
      const currentGameId = activePuzzle?.gameId;

      let fallbackDifferentGameIdx = -1;

      for (let offset = 1; offset < total; offset++) {
        const candidateIdx = (currentIndex + direction * offset + total) % total;
        const candidate = filteredPuzzles[candidateIdx];
        if (candidate.gameId !== currentGameId) {
          if (!solvedIds.includes(candidate.id)) {
            setPinnedSolvedId(null);
            setCurrentIndex(candidateIdx);
            onSelectPuzzleId(candidate.id);
            return;
          }
          if (fallbackDifferentGameIdx === -1) {
            fallbackDifferentGameIdx = candidateIdx;
          }
        }
      }

      const targetIdx =
        fallbackDifferentGameIdx !== -1
          ? fallbackDifferentGameIdx
          : (currentIndex + direction + total) % total;

      setPinnedSolvedId(null);
      setCurrentIndex(targetIdx);
      onSelectPuzzleId(filteredPuzzles[targetIdx].id);
    },
    [filteredPuzzles, activePuzzle?.gameId, currentIndex, solvedIds, onSelectPuzzleId]
  );

  const activeFiltersCount =
    (openingFilter !== "all" ? 1 : 0) +
    (severityFilter !== "all" ? 1 : 0) +
    (colorFilter !== "all" ? 1 : 0) +
    (hideSolved ? 1 : 0);

  return (
    <section className="rounded-2xl border border-slate-800/80 bg-[#101620]/95 p-3.5 shadow-xl shadow-black/30 sm:p-5">
      {/* Ultra-clean Compact Header */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-800/70 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-cyan-500/15 text-cyan-300 ring-1 ring-cyan-500/30">
            <Brain className="h-4 w-4" />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-bold text-slate-100 sm:text-base">
              Treino de Cálculo
            </h2>
            {isWarmup ? (
              <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-300 ring-1 ring-amber-500/30">
                Prévia
              </span>
            ) : (
              filteredPuzzles.length > 0 && (
                <span className="rounded-md bg-slate-800/90 px-2 py-0.5 font-mono-chess text-[11px] text-slate-300">
                  {currentIndex + 1}/{filteredPuzzles.length}
                  <span className="hidden text-slate-500 sm:inline">
                    {" "}• {distinctGamesCount} {distinctGamesCount === 1 ? "partida" : "partidas"}
                  </span>
                </span>
              )
            )}
          </div>
        </div>

        {/* Mode & Filter Toggles */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
              showFilters || activeFiltersCount > 0
                ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-200"
                : "border-slate-800 bg-[#0b1017] text-slate-300 hover:border-slate-700"
            }`}
            title="Filtrar por abertura, severidade ou cor"
          >
            <Filter className="h-3.5 w-3.5" />
            <span>Filtros</span>
            {activeFiltersCount > 0 && (
              <span className="rounded-full bg-emerald-500 px-1.5 py-0.2 font-mono-chess text-[10px] font-bold text-slate-950">
                {activeFiltersCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowEvalBar((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
              showEvalBar
                ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-200"
                : "border-slate-800 bg-[#0b1017] text-slate-300 hover:border-slate-700"
            }`}
            title="Exibir ou ocultar a barra vertical de avaliação do Stockfish"
          >
            <BarChart2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">
              {showEvalBar ? "Ocultar Barrinha" : "Barrinha"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setBlindfoldHideRecent((v) => !v);
              setBlindfoldRevealedBoard(false);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
              blindfoldHideRecent
                ? "border-cyan-400/60 bg-cyan-500/20 text-cyan-200"
                : "border-slate-800 bg-[#0b1017] text-slate-300 hover:border-slate-700"
            }`}
            title="Às cegas: oculta os últimos 2 semi-lances no tabuleiro"
          >
            <EyeOff className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Às Cegas</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setBlindfoldFreezeBoard((v) => !v);
              setBlindfoldRevealedBoard(false);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
              blindfoldFreezeBoard
                ? "border-violet-400/60 bg-violet-500/20 text-violet-200"
                : "border-slate-800 bg-[#0b1017] text-slate-300 hover:border-slate-700"
            }`}
            title="Congela o tabuleiro para visualizar a sequência completa mentalmente"
          >
            <Layers className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Posição Final</span>
          </button>
        </div>
      </div>

      {/* Collapsible Filter Bar (can always be collapsed even when filters are active!) */}
      {showFilters && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-800/80 bg-[#0b1017] p-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={openingFilter}
              onChange={(e) => {
                onOpeningFilterChange(e.target.value);
                setCurrentIndex(0);
              }}
              aria-label="Filtrar por abertura"
              className="rounded-lg border border-slate-700 bg-[#101620] px-2.5 py-1.5 text-xs font-medium text-slate-200 focus:border-cyan-500 focus:outline-none"
            >
              <option value="all">
                Todas as Aberturas ({sourcePuzzles.length}
                {isWarmup ? " prévias" : ""})
              </option>
              {openingFamilies.map(([fam, count]) => (
                <option key={fam} value={fam}>
                  {fam} ({count})
                </option>
              ))}
            </select>

            <select
              value={severityFilter}
              onChange={(e) => {
                setSeverityFilter(e.target.value as "all" | "blunder" | "mistake");
                setCurrentIndex(0);
              }}
              aria-label="Filtrar por severidade"
              className="rounded-lg border border-slate-700 bg-[#101620] px-2.5 py-1.5 text-xs font-medium text-slate-200 focus:border-cyan-500 focus:outline-none"
            >
              <option value="all">Mistakes & Blunders (≥100 cp)</option>
              <option value="blunder">Somente Blunders (≥200 cp)</option>
              <option value="mistake">Somente Mistakes (100–199 cp)</option>
            </select>

            <select
              value={colorFilter}
              onChange={(e) => {
                setColorFilter(e.target.value as "all" | PlayerColor);
                setCurrentIndex(0);
              }}
              aria-label="Filtrar por cor"
              className="rounded-lg border border-slate-700 bg-[#101620] px-2.5 py-1.5 text-xs font-medium text-slate-200 focus:border-cyan-500 focus:outline-none"
            >
              <option value="all">Brancas e Pretas</option>
              <option value="white">Apenas Brancas</option>
              <option value="black">Apenas Pretas</option>
            </select>

            <label className="ml-1 inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={hideSolved}
                onChange={(e) => {
                  setHideSolved(e.target.checked);
                  setCurrentIndex(0);
                }}
                className="h-3.5 w-3.5 rounded accent-emerald-500"
              />
              Ocultar resolvidos
            </label>
          </div>

          {activeFiltersCount > 0 && (
            <button
              type="button"
              onClick={() => {
                onOpeningFilterChange("all");
                setSeverityFilter("all");
                setColorFilter("all");
                setHideSolved(false);
              }}
              className="rounded-lg px-2 py-1 text-[11px] font-medium text-slate-400 hover:bg-slate-800 hover:text-slate-200"
            >
              Limpar
            </button>
          )}
        </div>
      )}

      {/* Empty state if filter matches 0 out of existing puzzles */}
      {!activePuzzle ? (
        <div className="mt-5 rounded-xl border border-dashed border-slate-700 bg-[#0b1017] p-8 text-center">
          <p className="text-sm font-medium text-slate-200">
            Nenhuma posição crítica encontrada com os filtros selecionados.
          </p>
          <button
            type="button"
            onClick={() => {
              onOpeningFilterChange("all");
              setSeverityFilter("all");
              setColorFilter("all");
              setHideSolved(false);
            }}
            className="mt-3 rounded-lg bg-emerald-500/20 px-4 py-2 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-500/40 hover:bg-emerald-500/30"
          >
            Limpar filtros
          </button>
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Eval Bar + Interactive Chessboard */}
          <div className="lg:col-span-6 xl:col-span-6">
            {isWarmup && (
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-950/25 px-3.5 py-2.5 text-xs text-amber-200">
                <span className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 shrink-0 text-amber-400" />
                  {hasGames && !hasAnalyzedGames
                    ? "Nenhuma partida analisada neste navegador ainda — clique em Analisar Agora para extrair seus erros reais (ou pratique os 5 desafios prévios abaixo)."
                    : "Pratique os 5 desafios prévios ou importe e analise suas partidas."}
                </span>
                {hasGames && !isAnalyzing && (
                  <button
                    type="button"
                    onClick={onStartAnalysis}
                    className="inline-flex items-center gap-1 rounded-lg bg-cyan-500/20 px-2.5 py-1 text-[11px] font-semibold text-cyan-200 ring-1 ring-cyan-500/40 hover:bg-cyan-500/30"
                  >
                    <Cpu className="h-3.5 w-3.5" />
                    Analisar Agora
                  </button>
                )}
              </div>
            )}

            {/* Blindfold Banner when active */}
            {isBlindfoldActive && (
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-cyan-500/40 bg-cyan-950/35 px-3.5 py-2.5 text-xs text-cyan-100">
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 font-semibold text-cyan-300">
                    <EyeOff className="h-4 w-4" />
                    Modo Cálculo às Cegas Ativo
                  </div>
                  {blindfoldHideRecent && activePuzzle.hiddenMovesSan.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-200">
                      <span>Últimos lances ocultos no tabuleiro:</span>
                      {activePuzzle.hiddenMovesSan.map((san, idx) => (
                        <span
                          key={`${san}-${idx}`}
                          className="font-mono-chess rounded bg-cyan-500/25 px-1.5 py-0.5 font-bold text-cyan-200 ring-1 ring-cyan-400/40"
                        >
                          {san}
                        </span>
                      ))}
                    </div>
                  )}
                  {blindfoldFreezeBoard && (
                    <p className="text-[11px] text-slate-300">
                      As peças permanecerão congeladas enquanto você calcula a sequência completa.
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setBlindfoldRevealedBoard(true)}
                  className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-2.5 py-1 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/25"
                >
                  <Eye className="h-3.5 w-3.5" />
                  Espiar Tabuleiro
                </button>
              </div>
            )}

            {/* Free Exploration Status Bar (appears once puzzle is finished!) */}
            {isFinished && (
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-violet-500/35 bg-violet-950/25 px-3 py-2 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-violet-200">
                    <Compass className="h-3.5 w-3.5 text-violet-400" />
                    Tabuleiro Livre
                  </span>
                  <span className="rounded bg-slate-800/90 px-1.5 py-0.5 text-[11px] text-slate-300">
                    Vez: {currentTurnSide === "white" ? "Brancas" : "Pretas"}
                  </span>
                  {liveEval && (
                    <span className="font-mono-chess rounded bg-emerald-500/15 px-2 py-0.5 text-[11px] text-emerald-300 ring-1 ring-emerald-500/30">
                      {liveEval.loading
                        ? "Stockfish avaliando..."
                        : `SF ${formatEval(liveEval.whiteCp, liveEval.mate)}${
                            liveEval.pvSan.length > 0
                              ? ` • ${liveEval.pvSan.slice(0, 3).join(" ")}`
                              : ""
                          }`}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleFreeFromStart}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                      replayPly === 0 && exploreHistory.length === 0
                        ? "border-violet-400/70 bg-violet-500/25 text-violet-100"
                        : "border-violet-500/35 bg-violet-500/10 text-violet-200 hover:bg-violet-500/20"
                    }`}
                    title="Voltar à posição inicial do desafio com o tabuleiro livre para movimentar peças"
                  >
                    <SkipBack className="h-3 w-3" />
                    Posição Inicial
                  </button>
                  <button
                    type="button"
                    onClick={handleTestRealMistake}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-500/35 bg-rose-500/10 px-2 py-1 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/20"
                    title="Carrega o lance que você jogou na partida para testar a refutação"
                  >
                    <FlaskConical className="h-3 w-3" />
                    Testar {activePuzzle.userMistakeSan}
                  </button>
                  {exploreHistory.length > 0 && (
                    <>
                      <button
                        type="button"
                        onClick={handleUndoExploreMove}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] font-medium text-slate-200 hover:bg-slate-800"
                      >
                        <Undo2 className="h-3 w-3" />
                        Desfazer
                      </button>
                      <button
                        type="button"
                        onClick={clearExploreState}
                        className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] font-medium text-slate-300 hover:bg-slate-800"
                      >
                        Voltar à linha
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}

            {/* Compact Mobile Match Strip right above the board */}
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#0b1017] px-3 py-2 text-xs lg:hidden">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                    activePuzzle.userColor === "white"
                      ? "bg-slate-100 text-slate-900"
                      : "bg-slate-800 text-slate-200 ring-1 ring-slate-600"
                  }`}
                >
                  {activePuzzle.userColor === "white" ? "Brancas" : "Pretas"}
                </span>
                <span className="font-mono-chess text-[11px] font-semibold text-cyan-300">
                  {activePuzzle.eco}
                </span>
                <span className="truncate text-[11px] text-slate-300">
                  vs. {activePuzzle.opponentUsername}
                </span>
              </div>
              <span className="inline-flex items-center gap-1 font-mono-chess text-[11px] text-slate-400">
                <Calendar className="h-3 w-3 text-slate-500" />
                {isWarmup ? "Prévia" : formatPuzzleDate(activePuzzle.endTime)}
              </span>
            </div>

            <div className="flex items-stretch gap-2.5">
              {/* Stockfish Evaluation Bar (hidden by default to avoid spoilers) */}
              {showEvalBar && (
                <div
                  className="relative flex w-7 shrink-0 flex-col overflow-hidden rounded-lg border border-slate-700 bg-slate-950"
                  title={`Avaliação Stockfish: ${formatEval(evalWhiteCp, evalMate)}`}
                >
                  <div
                    className="w-full bg-slate-800 transition-all duration-500"
                    style={{ height: `${100 - whiteBarPct}%` }}
                  />
                  <div
                    className="w-full bg-slate-100 transition-all duration-500"
                    style={{ height: `${whiteBarPct}%` }}
                  />
                  <span
                    className={`pointer-events-none absolute inset-x-0 text-center font-mono-chess text-[9px] font-bold ${
                      evalWhiteCp >= 0
                        ? "bottom-1.5 text-slate-900"
                        : "top-1.5 text-slate-200"
                    }`}
                  >
                    {formatEval(evalWhiteCp, evalMate)}
                  </span>
                </div>
              )}

              {/* Interactive Board (touch-none improves mobile drag responsiveness) */}
              <div className="relative flex-1 touch-none overflow-hidden rounded-xl border border-slate-700/90 shadow-2xl shadow-black/50">
                <Chessboard
                  key={activePuzzle.id}
                  options={{
                    id: `chessriddle-${activePuzzle.id.replace(/[^a-zA-Z0-9_-]+/g, "-")}`,
                    position: displayedFen,
                    boardOrientation: activePuzzle.userColor,
                    allowDragging: isFinished || (status === "playing" && !isBlindfoldActive),
                    allowDrawingArrows: true,
                    showNotation: true,
                    animationDurationInMs: 220,
                    darkSquareStyle: { backgroundColor: "#2d4356" },
                    lightSquareStyle: { backgroundColor: "#cbd5e1" },
                    squareStyles: customSquareStyles,
                    arrows: customArrows,
                    onPieceDrop: handlePieceDrop,
                    onSquareClick: handleSquareClick,
                  }}
                />
              </div>
            </div>

            {/* Official Game Moves Strip attached right below the board */}
            <div className="mt-2.5 rounded-xl border border-rose-500/25 bg-[#0b1017] px-3 py-2 text-[11px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 font-semibold text-rose-300">
                    <History className="h-3.5 w-3.5 text-rose-400" />
                    Partida oficial:
                  </span>
                  {!isFinished ? (
                    <span className="text-slate-300">
                      você jogou{" "}
                      <strong className="font-mono-chess rounded bg-rose-500/15 px-1.5 py-0.5 text-rose-200">
                        {activePuzzle.moveNumber}
                        {activePuzzle.userColor === "white" ? "." : "..."} {activePuzzle.userMistakeSan}
                      </strong>{" "}
                      <span className="font-mono-chess text-rose-300/90">
                        ({formatEval(activePuzzle.evalBeforeWhiteCp)} →{" "}
                        {formatEval(activePuzzle.evalAfterMistakeWhiteCp)})
                      </span>
                    </span>
                  ) : (
                    <div className="flex flex-wrap items-center gap-1 font-mono-chess">
                      {officialLineMoves.map((m, idx) => {
                        const isSelectedOfficial =
                          exploreBaseFen === activePuzzle.fen &&
                          exploreHistory.length === idx + 1 &&
                          exploreHistory[idx]?.uci === m.uci;
                        return (
                          <button
                            key={`${m.ply}-${m.uci}`}
                            type="button"
                            onClick={() => handleSelectOfficialPly(idx)}
                            className={`rounded px-1.5 py-0.5 text-[11px] transition ${
                              isSelectedOfficial
                                ? "bg-rose-500 font-bold text-white"
                                : idx === 0
                                ? "bg-rose-500/20 font-semibold text-rose-200 hover:bg-rose-500/35"
                                : "bg-slate-800/90 text-slate-200 hover:bg-slate-700"
                            }`}
                            title="Clique para colocar esta posição da partida oficial no tabuleiro livre"
                          >
                            {m.side === "white"
                              ? `${m.moveNumber}. `
                              : idx === 0
                              ? `${m.moveNumber}... `
                              : ""}
                            {m.san}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 font-mono-chess text-[10px]">
                  {isFinished && (
                    <span className="text-rose-300/90">
                      {formatEval(activePuzzle.evalBeforeWhiteCp)} →{" "}
                      {formatEval(activePuzzle.evalAfterMistakeWhiteCp)}
                    </span>
                  )}
                  {!isWarmup && (
                    <span className="text-slate-500">
                      {formatPuzzleDate(activePuzzle.endTime)}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Stockfish Principal Variation + Holistic Global Idea right below the board (hidden until solved/revealed) */}
            {isFinished && explainedSolution && explainedPv.length > 0 && (
              <div className="mt-2.5 rounded-xl border border-emerald-500/30 bg-emerald-950/15 p-3 text-xs">
                {/* Global Idea Summary Banner */}
                <div className="mb-2.5 rounded-lg border border-emerald-500/25 bg-[#0b1017]/90 p-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300 ring-1 ring-emerald-500/35">
                        Ideia Global: {explainedSolution.globalTheme}
                      </span>
                      {explainedSolution.materialOutcome && (
                        <span className="font-mono-chess rounded bg-cyan-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-200">
                          {explainedSolution.materialOutcome}
                        </span>
                      )}
                    </div>
                    <span className="font-mono-chess text-[11px] font-semibold text-emerald-300">
                      Eval: {formatEval(activePuzzle.evalBestWhiteCp, activePuzzle.mateIn)}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-slate-200">
                    {explainedSolution.globalSummary}
                  </p>
                  {explainedSolution.mistakeWhyFailed && (
                    <p className="mt-1 text-[11px] leading-relaxed text-rose-300/90">
                      ↳ {explainedSolution.mistakeWhyFailed}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-300">
                      <GitBranch className="h-3.5 w-3.5 text-emerald-400" />
                      Linha Stockfish:
                    </span>
                    <button
                      type="button"
                      onClick={() => handleSelectTreeNode(0)}
                      className={`font-mono-chess rounded px-1.5 py-0.5 text-[11px] transition ${
                        replayPly === 0 && exploreHistory.length === 0
                          ? "bg-emerald-500 font-bold text-slate-950"
                          : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                      }`}
                    >
                      Início
                    </button>
                    {explainedPv.map((step) => {
                      const isActive =
                        replayPly === step.plyIndex + 1 && exploreHistory.length === 0;
                      return (
                        <button
                          key={step.plyIndex}
                          type="button"
                          onClick={() => handleSelectTreeNode(step.plyIndex + 1)}
                          className={`font-mono-chess rounded px-1.5 py-0.5 text-[11px] transition ${
                            isActive
                              ? "bg-emerald-500 font-bold text-slate-950"
                              : "bg-slate-800/90 text-slate-100 hover:bg-slate-700"
                          }`}
                        >
                          {step.side === "white"
                            ? `${step.moveNumber}. `
                            : step.plyIndex === 0
                            ? `${step.moveNumber}... `
                            : ""}
                          {step.san}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Clickable move-by-move ideas directly alongside the board */}
                <div className="mt-2.5 space-y-1.5 border-t border-emerald-500/20 pt-2">
                  {explainedPv.map((step) => {
                    const isActive =
                      replayPly === step.plyIndex + 1 && exploreHistory.length === 0;
                    return (
                      <button
                        key={`board-idea-${step.plyIndex}`}
                        type="button"
                        onClick={() => handleSelectTreeNode(step.plyIndex + 1)}
                        className={`flex w-full items-start gap-2 rounded-lg border px-2.5 py-1.5 text-left transition ${
                          isActive
                            ? "border-emerald-400/60 bg-emerald-500/15"
                            : "border-slate-800/80 bg-[#0b1017]/80 hover:border-emerald-500/35 hover:bg-slate-800/50"
                        }`}
                      >
                        <span
                          className={`mt-0.5 shrink-0 rounded px-1.5 py-0.5 font-mono-chess text-[11px] font-bold ${
                            isActive
                              ? "bg-emerald-500 text-slate-950"
                              : step.isUserMove
                              ? "bg-emerald-500/20 text-emerald-200"
                              : "bg-cyan-500/20 text-cyan-200"
                          }`}
                        >
                          {step.side === "white"
                            ? `${step.moveNumber}.`
                            : `${step.moveNumber}...`}
                          {step.san}
                        </span>
                        <div className="min-w-0 flex-1 text-[11px] leading-snug">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`text-[10px] font-bold uppercase tracking-wide ${
                                step.isUserMove ? "text-emerald-300" : "text-cyan-300"
                              }`}
                            >
                              {step.isUserMove ? "Você" : "Stockfish"}
                            </span>
                            <span className="rounded bg-slate-800 px-1.5 py-0.2 text-[10px] font-medium text-slate-300">
                              {step.tag}
                            </span>
                          </div>
                          <p className="mt-0.5 text-slate-300">{step.idea}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Free Exploration Move Trail */}
            {isFinished && exploreHistory.length > 0 && (
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5 rounded-xl border border-violet-500/25 bg-[#0b1017] px-3 py-2 text-[11px]">
                <span className="font-semibold text-violet-300">Variante livre:</span>
                {exploreHistory.map((m, idx) => (
                  <span
                    key={`${m.uci}-${idx}`}
                    className="font-mono-chess rounded bg-violet-500/15 px-1.5 py-0.5 text-violet-200"
                  >
                    {m.san}
                  </span>
                ))}
              </div>
            )}

            {/* Quick Board Control Bar directly below the board (easy thumb access on mobile!) */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800/90 bg-[#0b1017] p-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={toggleSound}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-2 text-xs font-semibold transition ${
                    soundEnabled
                      ? "border-cyan-500/40 bg-cyan-500/15 text-cyan-300"
                      : "border-slate-700 bg-slate-900 text-slate-500 hover:bg-slate-800 hover:text-slate-300"
                  }`}
                  title={soundEnabled ? "Silenciar sons das peças" : "Ativar sons das peças"}
                >
                  {soundEnabled ? (
                    <Volume2 className="h-3.5 w-3.5" />
                  ) : (
                    <VolumeX className="h-3.5 w-3.5" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setShowEvalBar((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-2 text-xs font-semibold transition ${
                    showEvalBar
                      ? "border-emerald-500/45 bg-emerald-500/15 text-emerald-300"
                      : "border-slate-700 bg-slate-900 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
                  }`}
                  title={showEvalBar ? "Ocultar barra de avaliação" : "Mostrar barra de avaliação"}
                >
                  <BarChart2 className="h-3.5 w-3.5" />
                </button>

                <button
                  type="button"
                  disabled={status !== "playing"}
                  onClick={() => setHintLevel((h) => (h < 2 ? ((h + 1) as 1 | 2) : 2))}
                  className="inline-flex items-center gap-1 rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 py-2 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/20 disabled:opacity-40"
                  title="Pedir dica"
                >
                  <Lightbulb className="h-3.5 w-3.5" />
                  <span>
                    {hintLevel === 0 ? "Dica" : hintLevel === 1 ? "Seta" : "Ativa"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => resetPuzzleState(activePuzzle)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs font-semibold text-slate-300 transition hover:bg-slate-800"
                  title="Reiniciar posição"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Reiniciar</span>
                </button>

                {status === "playing" && (
                  <button
                    type="button"
                    onClick={handleRevealSolution}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs font-medium text-slate-400 transition hover:border-rose-500/40 hover:text-rose-300"
                    title="Ver solução"
                  >
                    Solução
                  </button>
                )}
              </div>

              {filteredPuzzles.length > 0 && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={filteredPuzzles.length <= 1}
                    onClick={() => goToDifferentGame(-1)}
                    className="rounded-lg border border-slate-700 bg-slate-900 p-2 text-slate-300 transition hover:bg-slate-800 disabled:opacity-35"
                    title="Partida anterior"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    disabled={filteredPuzzles.length <= 1}
                    onClick={() => goToDifferentGame(1)}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 shadow-md shadow-emerald-500/20 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <span>
                      {filteredPuzzles.length <= 1
                        ? "Único"
                        : distinctGamesCount > 1
                        ? "Próxima Partida"
                        : "Próximo"}
                    </span>
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Right: Context, Progress, Feedback, Variation Tree */}
          <div className="flex flex-col justify-between space-y-4 lg:col-span-6 xl:col-span-6">
            <div className="space-y-4">
              {/* Puzzle Metadata Card */}
              <div className="rounded-xl border border-slate-800 bg-[#0b1017] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-bold uppercase ${
                        activePuzzle.severity === "blunder"
                          ? "bg-rose-500/20 text-rose-300 ring-1 ring-rose-500/40"
                          : "bg-orange-500/20 text-orange-300 ring-1 ring-orange-500/40"
                      }`}
                    >
                      {activePuzzle.severity} ({formatEval(activePuzzle.evalBeforeWhiteCp)} →{" "}
                      {formatEval(activePuzzle.evalAfterMistakeWhiteCp)})
                    </span>
                    <span className="font-mono-chess rounded bg-slate-800 px-1.5 py-0.5 text-xs font-semibold text-cyan-300">
                      {activePuzzle.eco}
                    </span>
                    <span
                      className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                        activePuzzle.userColor === "white"
                          ? "bg-slate-100 text-slate-900"
                          : "bg-slate-800 text-slate-200 ring-1 ring-slate-600"
                      }`}
                    >
                      Jogam as {activePuzzle.userColor === "white" ? "Brancas" : "Pretas"}
                    </span>
                  </div>

                  {!isWarmup && (
                    <a
                      href={activePuzzle.gameUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-400 hover:text-emerald-300"
                    >
                      Ver Partida
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>

                <h3 className="mt-2.5 text-sm font-bold text-slate-100">
                  {activePuzzle.openingName}
                </h3>
                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400">
                  <span className="inline-flex items-center gap-1 rounded bg-slate-800/80 px-1.5 py-0.5 font-mono-chess text-[11px] text-slate-200">
                    <Calendar className="h-3 w-3 text-emerald-400" />
                    {isWarmup ? "Prévia" : formatPuzzleDate(activePuzzle.endTime)}
                  </span>
                  <span>
                    Lance {activePuzzle.moveNumber} vs.{" "}
                    <strong className="text-slate-200">{activePuzzle.opponentUsername}</strong> (
                    {activePuzzle.opponentRating}) •{" "}
                    <span className="text-slate-300">{activePuzzle.openingFamily}</span>
                  </span>
                </div>

                {/* Progress Steps Indicator */}
                <div className="mt-3.5">
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="text-slate-400">
                      Progresso da Linha Principal ({activePuzzle.solutionUci.length} semi-lances)
                    </span>
                    <span className="font-mono-chess font-semibold text-emerald-300">
                      {Math.min(userMovesCompleted, totalUserMovesRequired)} /{" "}
                      {totalUserMovesRequired} lances seus
                    </span>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {activePuzzle.solutionSan.map((san, idx) => {
                      const isDone = idx < stepIndex || isFinished;
                      const isCurrent = idx === stepIndex && status === "playing";
                      const isUserPly = idx % 2 === 0;
                      return (
                        <div
                          key={idx}
                          className={`rounded-lg border px-2 py-1.5 text-center font-mono-chess text-[11px] font-semibold transition ${
                            isDone
                              ? isUserPly
                                ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-200"
                                : "border-cyan-500/40 bg-cyan-500/15 text-cyan-200"
                              : isCurrent
                              ? "border-amber-400/70 bg-amber-500/15 text-amber-200 animate-pulse"
                              : "border-slate-800 bg-[#090d14] text-slate-500"
                          }`}
                        >
                          <div className="text-[9px] uppercase opacity-70">
                            {isUserPly ? "Você" : "SF"}
                          </div>
                          <div>{isDone ? san : "?"}</div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Feedback Banner */}
              <div
                className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-xs leading-relaxed ${
                  feedback.tone === "success"
                    ? "border-emerald-500/40 bg-emerald-950/30 text-emerald-200"
                    : feedback.tone === "error"
                    ? "border-rose-500/40 bg-rose-950/30 text-rose-200"
                    : feedback.tone === "warning"
                    ? "border-amber-500/40 bg-amber-950/30 text-amber-200"
                    : "border-slate-800 bg-[#0b1017] text-slate-300"
                }`}
              >
                {feedback.tone === "success" ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                ) : feedback.tone === "error" ? (
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                ) : (
                  <Brain className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400" />
                )}
                <div className="flex-1">
                  <p>{feedback.text}</p>
                  {wrongAttempts > 0 && status === "playing" && (
                    <p className="mt-1 text-[11px] opacity-75">
                      Tentativas incorretas nesta posição: {wrongAttempts}
                    </p>
                  )}
                </div>
              </div>

              {/* Variation Tree Panel */}
              <div className="rounded-xl border border-slate-800 bg-[#0b1017] p-4">
                <div className="mb-3 flex items-center justify-between">
                  <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-300">
                    <GitBranch className="h-4 w-4 text-emerald-400" />
                    Árvore de Variantes
                  </h4>
                  {isFinished && (
                    <span className="text-[11px] text-slate-400">
                      Clique nos nós ou mova no tabuleiro
                    </span>
                  )}
                </div>

                {/* Branch 1: Mistake played in real game */}
                <div className="rounded-lg border border-rose-500/25 bg-rose-950/20 p-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-rose-300">
                      ✗ Jogado na partida ({activePuzzle.moveNumber}
                      {activePuzzle.userColor === "white" ? "." : "..."}):{" "}
                      <span className="font-mono-chess text-rose-200">
                        {activePuzzle.userMistakeSan}
                      </span>
                    </span>
                    <span className="font-mono-chess text-[11px] text-rose-300">
                      {formatEval(activePuzzle.evalBeforeWhiteCp)} →{" "}
                      {formatEval(activePuzzle.evalAfterMistakeWhiteCp)}
                    </span>
                  </div>
                </div>

                {/* Branch 2: Principal Variation */}
                <div className="mt-2.5 rounded-lg border border-emerald-500/25 bg-emerald-950/15 p-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-emerald-300">
                      ✓ Linha Principal Stockfish
                    </span>
                    <span className="font-mono-chess text-[11px] text-emerald-300">
                      {isFinished
                        ? `Eval: ${formatEval(activePuzzle.evalBestWhiteCp, activePuzzle.mateIn)}`
                        : "Oculta até concluir"}
                    </span>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-1.5 font-mono-chess">
                    {isFinished && (
                      <button
                        type="button"
                        onClick={() => handleSelectTreeNode(0)}
                        className={`rounded px-2 py-1 text-[11px] transition ${
                          replayPly === 0 && exploreHistory.length === 0
                            ? "bg-emerald-500 text-slate-950 font-bold"
                            : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                        }`}
                      >
                        Início
                      </button>
                    )}

                    {activePuzzle.solutionSan.map((san, idx) => {
                      const visible = idx < stepIndex || isFinished;
                      const clickable = isFinished;
                      const isActiveNode =
                        replayPly === idx + 1 && exploreHistory.length === 0;
                      return (
                        <button
                          key={idx}
                          type="button"
                          disabled={!clickable}
                          onClick={() => clickable && handleSelectTreeNode(idx + 1)}
                          className={`rounded px-2 py-1 text-[11px] transition ${
                            isActiveNode
                              ? "bg-emerald-500 font-bold text-slate-950"
                              : visible
                              ? "bg-slate-800/90 text-slate-100 hover:bg-slate-700"
                              : "bg-slate-900 text-slate-600"
                          }`}
                        >
                          {idx % 2 === 0 ? `${Math.floor(idx / 2) + 1}. ` : ""}
                          {visible ? san : "•••"}
                        </button>
                      );
                    })}
                  </div>

                  {/* Step-by-step tactical ideas inside the Variation Tree (hidden until finished) */}
                  {isFinished && explainedSolution && explainedPv.length > 0 && (
                    <div className="mt-3 space-y-2 border-t border-emerald-500/20 pt-2.5">
                      <div className="rounded-lg bg-[#0b1017]/80 px-2.5 py-2 text-[11px] leading-snug text-slate-200">
                        <span className="font-bold text-emerald-300">
                          {explainedSolution.globalTheme}:{" "}
                        </span>
                        {explainedSolution.globalSummary}
                        {explainedSolution.mistakeWhyFailed && (
                          <div className="mt-1 text-rose-300/90">
                            ↳ {explainedSolution.mistakeWhyFailed}
                          </div>
                        )}
                      </div>
                      <div className="space-y-1">
                        {explainedPv.map((step) => {
                          const isActive =
                            replayPly === step.plyIndex + 1 && exploreHistory.length === 0;
                          return (
                            <button
                              key={`tree-idea-${step.plyIndex}`}
                              type="button"
                              onClick={() => handleSelectTreeNode(step.plyIndex + 1)}
                              className={`flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left text-[11px] transition ${
                                isActive
                                  ? "bg-emerald-500/15 ring-1 ring-emerald-400/50"
                                  : "hover:bg-slate-800/50"
                              }`}
                            >
                              <span
                                className={`mt-0.5 shrink-0 font-mono-chess font-bold ${
                                  step.isUserMove ? "text-emerald-300" : "text-cyan-300"
                                }`}
                              >
                                {step.side === "white"
                                  ? `${step.moveNumber}.`
                                  : `${step.moveNumber}...`}
                                {step.san}
                              </span>
                              <span className="leading-snug text-slate-300">
                                <strong className="mr-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                                  [{step.tag}]
                                </strong>
                                {step.idea}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
