import { Chess } from "chess.js";
import type {
  AnalyzedGame,
  MoveAnalysis,
  MoveClassification,
  PlayerColor,
  RawChessGame,
  TacticalPuzzle,
} from "@/types/chess";
import type { EngineEvalResult, StockfishClient } from "./stockfish-client";

const EVAL_CLAMP_CP = 1000;

function clampCp(cp: number): number {
  return Math.max(-EVAL_CLAMP_CP, Math.min(EVAL_CLAMP_CP, cp));
}

function normalizedEvalCp(scoreCp: number, mate: number | null): number {
  if (mate !== null) {
    if (mate > 0) return EVAL_CLAMP_CP;
    if (mate < 0) return -EVAL_CLAMP_CP;
  }
  return clampCp(scoreCp);
}

function winPercent(cp: number): number {
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
}

function moveAccuracyFromCp(evalBeforeCp: number, evalAfterCp: number): number {
  const wb = winPercent(evalBeforeCp);
  const wa = winPercent(evalAfterCp);
  const diff = Math.max(0, wb - wa);
  return Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * diff) - 3.1669));
}

export function classifyMove(cpLoss: number): MoveClassification {
  if (cpLoss <= 10) return "best";
  if (cpLoss < 25) return "excellent";
  if (cpLoss < 50) return "good";
  if (cpLoss < 100) return "inaccuracy";
  if (cpLoss < 200) return "mistake";
  return "blunder";
}

function uciToSanList(fen: string, uciMoves: string[], maxPlies = 5): {
  validUci: string[];
  validSan: string[];
} {
  const board = new Chess(fen);
  const validUci: string[] = [];
  const validSan: string[] = [];

  for (const uci of uciMoves.slice(0, maxPlies)) {
    if (uci.length < 4) break;
    const from = uci.slice(0, 2);
    const to = uci.slice(2, 4);
    const promotion = uci.length > 4 ? uci[4] : undefined;
    try {
      const move = board.move({ from, to, promotion });
      if (!move) break;
      validUci.push(uci);
      validSan.push(move.san);
    } catch {
      break;
    }
  }

  return { validUci, validSan };
}

function loadPgnSafe(pgn: string): Chess {
  const chess = new Chess();
  try {
    chess.loadPgn(pgn);
    return chess;
  } catch {
    // Strip clock/eval comments and retry
    const cleaned = pgn
      .replace(/\{[^}]*\}/g, "")
      .replace(/\$\d+/g, "")
      .trim();
    const fallback = new Chess();
    fallback.loadPgn(cleaned);
    return fallback;
  }
}

/**
 * Ensures the extracted ChessRiddle puzzle has a deep, concrete principal variation
 * of 3 to 5 plies (odd number so the player executes both the opening blow and the follow-up).
 */
async function buildVerifiedPuzzleLine(
  engine: StockfishClient,
  fen: string,
  initialPvUci: string[],
  refineDepth: number,
  signal?: AbortSignal
): Promise<{
  solutionUci: string[];
  solutionSan: string[];
  evalBestSideCp: number;
  mateIn: number | null;
}> {
  const refined = await engine.evaluatePosition(fen, refineDepth, signal);
  let pv = refined.pvUci.length >= initialPvUci.length ? refined.pvUci : initialPvUci;
  if (pv.length === 0 && refined.bestMoveUci) {
    pv = [refined.bestMoveUci];
  }

  // Validate and extend PV up to 5 plies if engine returned a short TT cutoff PV
  const board = new Chess(fen);
  const solutionUci: string[] = [];
  const solutionSan: string[] = [];

  for (const uci of pv.slice(0, 5)) {
    const from = uci.slice(0, 2);
    const to = uci.slice(2, 4);
    const promotion = uci.length > 4 ? uci[4] : undefined;
    try {
      const m = board.move({ from, to, promotion });
      if (!m) break;
      solutionUci.push(uci);
      solutionSan.push(m.san);
    } catch {
      break;
    }
  }

  // Extend up to 5 plies if game isn't over yet
  while (solutionUci.length < 5 && !board.isGameOver()) {
    const extEval = await engine.evaluatePosition(
      board.fen(),
      Math.max(10, refineDepth - 2),
      signal
    );
    if (!extEval.bestMoveUci) break;
    const uci = extEval.bestMoveUci;
    const from = uci.slice(0, 2);
    const to = uci.slice(2, 4);
    const promotion = uci.length > 4 ? uci[4] : undefined;
    try {
      const m = board.move({ from, to, promotion });
      if (!m) break;
      solutionUci.push(uci);
      solutionSan.push(m.san);
    } catch {
      break;
    }
  }

  // Prefer odd length (5 or 3 plies) so user makes both first and final move,
  // unless the sequence ends in checkmate on an earlier ply.
  let finalLen = solutionUci.length;
  if (finalLen === 4 && !board.isCheckmate()) {
    finalLen = 3;
  } else if (finalLen === 2 && !board.isCheckmate()) {
    finalLen = 1;
  }

  return {
    solutionUci: solutionUci.slice(0, finalLen),
    solutionSan: solutionSan.slice(0, finalLen),
    evalBestSideCp: normalizedEvalCp(refined.scoreCp, refined.mate),
    mateIn: refined.mate,
  };
}

export async function analyzeGameWithStockfish(params: {
  game: RawChessGame;
  username: string;
  engine: StockfishClient;
  depth?: number;
  signal?: AbortSignal;
  onMoveProgress?: (currentPly: number, totalPlies: number) => void;
}): Promise<AnalyzedGame> {
  const { game, username, engine, signal, onMoveProgress } = params;
  const depth = params.depth ?? 11;

  const parsed = loadPgnSafe(game.pgn);
  const history = parsed.history({ verbose: true });

  // Replay to capture FENs before/after each ply
  const replay = new Chess();
  const fens: string[] = [replay.fen()];
  const ucis: string[] = [];
  const sans: string[] = [];

  for (const move of history) {
    const uci = `${move.from}${move.to}${move.promotion ?? ""}`;
    ucis.push(uci);
    sans.push(move.san);
    replay.move(move);
    fens.push(replay.fen());
  }

  const totalPlies = history.length;
  engine.newGame();

  // Evaluate each position fen[0..totalPlies] once.
  // Optimization: startpos (ply 0) has a well-known ~+20cp white eval.
  const evals: EngineEvalResult[] = new Array(totalPlies + 1);
  evals[0] = {
    bestMoveUci: "e2e4",
    scoreCp: 20,
    mate: null,
    pvUci: ["e2e4", "e7e5", "g1f3"],
    depth,
  };

  for (let i = 1; i <= totalPlies; i++) {
    if (signal?.aborted) {
      throw new DOMException("Análise cancelada", "AbortError");
    }

    const pos = new Chess(fens[i]);
    if (pos.isCheckmate()) {
      // Side to move is checkmated -> mate in 0 against side to move
      evals[i] = {
        bestMoveUci: "",
        scoreCp: -10000,
        mate: -0.1, // sentinel for checkmated side
        pvUci: [],
        depth,
      };
    } else if (pos.isDraw() || pos.isStalemate()) {
      evals[i] = {
        bestMoveUci: "",
        scoreCp: 0,
        mate: null,
        pvUci: [],
        depth,
      };
    } else {
      // Slightly faster depth for first 4 plies (standard opening book)
      const effectiveDepth = i <= 4 ? Math.max(8, depth - 2) : depth;
      evals[i] = await engine.evaluatePosition(fens[i], effectiveDepth, signal);
    }

    onMoveProgress?.(i, totalPlies);
  }

  const moves: MoveAnalysis[] = [];
  const puzzles: TacticalPuzzle[] = [];

  let userMovesCount = 0;
  let totalUserCpLoss = 0;
  let totalUserAcc = 0;
  let inaccuracies = 0;
  let mistakes = 0;
  let blunders = 0;

  let openingMovesCount = 0;
  let openingCpLoss = 0;
  let openingInaccuracies = 0;
  let openingMistakes = 0;
  let openingBlunders = 0;

  for (let i = 0; i < totalPlies; i++) {
    const ply = i + 1;
    const moveNumber = Math.floor(i / 2) + 1;
    const side: PlayerColor = i % 2 === 0 ? "white" : "black";
    const isUserMove = side === game.userColor;

    const beforeRes = evals[i];
    const afterRes = evals[i + 1];

    // Before eval is from mover's (`side`) perspective
    const evalBeforeCp = normalizedEvalCp(beforeRes.scoreCp, beforeRes.mate);
    // After eval is from opponent's perspective, so negate for mover's perspective
    const evalAfterCp = -normalizedEvalCp(afterRes.scoreCp, afterRes.mate);

    const playedUci = ucis[i];
    const isBestMove = beforeRes.bestMoveUci && playedUci === beforeRes.bestMoveUci;

    let cpLoss = isBestMove ? 0 : Math.max(0, evalBeforeCp - evalAfterCp);
    // Avoid classifying moves in totally lost/won trivial positions as extreme blunders for accuracy
    if (evalBeforeCp >= 750 && evalAfterCp >= 600) {
      cpLoss = Math.min(cpLoss, 30);
    }

    const classification = classifyMove(cpLoss);

    // Eval from White's perspective AFTER the move
    const evalWhiteCp = side === "white" ? evalAfterCp : -evalAfterCp;
    const evalBeforeWhiteCp = side === "white" ? evalBeforeCp : -evalBeforeCp;

    const { validUci: pvUci, validSan: pvSan } = uciToSanList(
      fens[i],
      beforeRes.pvUci.length > 0
        ? beforeRes.pvUci
        : beforeRes.bestMoveUci
        ? [beforeRes.bestMoveUci]
        : [],
      6
    );

    const bestMoveUci = pvUci[0] || beforeRes.bestMoveUci || playedUci;
    const bestMoveSan = pvSan[0] || sans[i];

    moves.push({
      ply,
      moveNumber,
      side,
      isUserMove,
      san: sans[i],
      uci: playedUci,
      fenBefore: fens[i],
      fenAfter: fens[i + 1],
      evalBeforeCp,
      evalAfterCp,
      evalWhiteCp,
      mateBefore: beforeRes.mate,
      mateAfter: afterRes.mate !== null ? -afterRes.mate : null,
      cpLoss,
      classification,
      bestMoveUci,
      bestMoveSan,
      pvUci,
      pvSan,
    });

    if (isUserMove) {
      userMovesCount++;
      totalUserCpLoss += cpLoss;
      totalUserAcc += moveAccuracyFromCp(evalBeforeCp, evalAfterCp);

      if (classification === "inaccuracy") inaccuracies++;
      if (classification === "mistake") mistakes++;
      if (classification === "blunder") blunders++;

      if (moveNumber <= 15) {
        openingMovesCount++;
        openingCpLoss += cpLoss;
        if (classification === "inaccuracy") openingInaccuracies++;
        if (classification === "mistake") openingMistakes++;
        if (classification === "blunder") openingBlunders++;
      }

      // Extract critical ChessRiddle puzzle on Mistakes/Blunders (cpLoss >= 100)
      // Exclude moves where the position was already completely hopeless (< -480cp)
      // or where ply < 4 (very first opening moves).
      if (
        cpLoss >= 100 &&
        ply >= 4 &&
        evalBeforeCp > -480 &&
        bestMoveUci &&
        bestMoveUci !== playedUci
      ) {
        const refineDepth = Math.min(14, Math.max(depth + 1, 12));
        const verified = await buildVerifiedPuzzleLine(
          engine,
          fens[i],
          pvUci,
          refineDepth,
          signal
        );

        // Require at least 3 plies (or forced checkmate) for ChessRiddle multi-move calculation
        if (
          verified.solutionUci.length >= 3 ||
          (verified.solutionUci.length >= 1 && verified.mateIn !== null && verified.mateIn > 0)
        ) {
          // Ensure the refined best move isn't identical to the move the user actually played
          if (verified.solutionUci[0] !== playedUci) {
            const lookback = Math.min(2, i);
            const blindfoldIdx = i - lookback;
            const hiddenMovesSan = sans.slice(blindfoldIdx, i);
            const hiddenMovesUci = ucis.slice(blindfoldIdx, i);

            const evalBestWhiteCp =
              side === "white" ? verified.evalBestSideCp : -verified.evalBestSideCp;

            puzzles.push({
              id: `${game.id}#ply-${ply}`,
              gameId: game.id,
              gameUrl: game.url,
              endTime: game.endTime,
              timeClass: game.timeClass,
              eco: game.eco,
              openingName: game.openingName,
              openingFamily: game.openingFamily,
              userColor: game.userColor,
              opponentUsername: game.opponentUsername,
              opponentRating: game.opponentRating,
              moveNumber,
              ply,
              fen: fens[i],
              blindfoldStartFen: fens[blindfoldIdx],
              hiddenMovesSan,
              hiddenMovesUci,
              userMistakeSan: sans[i],
              userMistakeUci: playedUci,
              cpLoss: Math.round(cpLoss),
              severity: cpLoss >= 200 ? "blunder" : "mistake",
              evalBeforeWhiteCp,
              evalAfterMistakeWhiteCp: evalWhiteCp,
              evalBestWhiteCp,
              mateIn: verified.mateIn,
              solutionUci: verified.solutionUci,
              solutionSan: verified.solutionSan,
            });
          }
        }
      }
    }
  }

  const acpl = userMovesCount > 0 ? Math.round((totalUserCpLoss / userMovesCount) * 10) / 10 : 0;
  const openingAcpl =
    openingMovesCount > 0 ? Math.round((openingCpLoss / openingMovesCount) * 10) / 10 : acpl;
  const accuracyEstimate =
    userMovesCount > 0 ? Math.round((totalUserAcc / userMovesCount) * 10) / 10 : 0;

  // Keep highest-impact puzzles first (max 4 per game so no single chaotic game floods the queue)
  puzzles.sort((a, b) => b.cpLoss - a.cpLoss);

  return {
    game,
    username: username.toLowerCase(),
    analyzedAt: Date.now(),
    depth,
    engineName: engine.getEngineName(),
    moves,
    userMovesCount,
    acpl,
    openingAcpl,
    openingMovesCount,
    accuracyEstimate,
    inaccuracies,
    mistakes,
    blunders,
    openingInaccuracies,
    openingMistakes,
    openingBlunders,
    puzzles: puzzles.slice(0, 4),
  };
}
