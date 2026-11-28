import type {
  AnalyzedGame,
  OpeningAggregate,
  PlayerColor,
  RawChessGame,
  TacticalPuzzle,
  WeaknessInsight,
} from "@/types/chess";

export interface OverallSummary {
  totalGames: number;
  analyzedGames: number;
  wins: number;
  draws: number;
  losses: number;
  winRate: number;
  overallAcpl: number;
  overallOpening15Acpl: number;
  overallAccuracy: number;
  inaccuraciesPer100: number;
  mistakesPer100: number;
  blundersPer100: number;
  totalPuzzles: number;
  totalUserMoves: number;
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

export function computeOverallSummary(
  rawGames: RawChessGame[],
  analyzedMap: Record<string, AnalyzedGame>
): OverallSummary {
  const totalGames = rawGames.length;
  let wins = 0;
  let draws = 0;
  let losses = 0;

  let analyzedGames = 0;
  let totalUserMoves = 0;
  let weightedCpLoss = 0;
  let totalOpening15Moves = 0;
  let weightedOpening15CpLoss = 0;
  let totalAccuracySum = 0;
  let totalInacc = 0;
  let totalMist = 0;
  let totalBlund = 0;
  let totalPuzzles = 0;

  for (const g of rawGames) {
    if (g.userResult === "win") wins++;
    else if (g.userResult === "draw") draws++;
    else losses++;

    const analyzed = analyzedMap[g.id];
    if (analyzed) {
      analyzedGames++;
      totalUserMoves += analyzed.userMovesCount;
      weightedCpLoss += analyzed.acpl * analyzed.userMovesCount;
      totalOpening15Moves += analyzed.openingMovesCount;
      weightedOpening15CpLoss += analyzed.openingAcpl * analyzed.openingMovesCount;
      totalAccuracySum += analyzed.accuracyEstimate;
      totalInacc += analyzed.inaccuracies;
      totalMist += analyzed.mistakes;
      totalBlund += analyzed.blunders;
      totalPuzzles += analyzed.puzzles.length;
    }
  }

  return {
    totalGames,
    analyzedGames,
    wins,
    draws,
    losses,
    winRate: totalGames > 0 ? round1((wins / totalGames) * 100) : 0,
    overallAcpl: totalUserMoves > 0 ? round1(weightedCpLoss / totalUserMoves) : 0,
    overallOpening15Acpl:
      totalOpening15Moves > 0 ? round1(weightedOpening15CpLoss / totalOpening15Moves) : 0,
    overallAccuracy: analyzedGames > 0 ? round1(totalAccuracySum / analyzedGames) : 0,
    inaccuraciesPer100: totalUserMoves > 0 ? round1((totalInacc / totalUserMoves) * 100) : 0,
    mistakesPer100: totalUserMoves > 0 ? round1((totalMist / totalUserMoves) * 100) : 0,
    blundersPer100: totalUserMoves > 0 ? round1((totalBlund / totalUserMoves) * 100) : 0,
    totalPuzzles,
    totalUserMoves,
  };
}

export function aggregateByOpening(
  rawGames: RawChessGame[],
  analyzedMap: Record<string, AnalyzedGame>
): OpeningAggregate[] {
  interface Bucket {
    eco: string;
    openingName: string;
    openingFamily: string;
    color: PlayerColor;
    gamesCount: number;
    analyzedGamesCount: number;
    wins: number;
    draws: number;
    losses: number;
    totalUserMoves: number;
    totalCpLoss: number;
    totalOpening15Moves: number;
    totalOpening15CpLoss: number;
    inaccuracies: number;
    mistakes: number;
    blunders: number;
    opening15Inaccuracies: number;
    opening15Mistakes: number;
    opening15Blunders: number;
    puzzlesCount: number;
  }

  const buckets = new Map<string, Bucket>();

  for (const g of rawGames) {
    const key = `${g.eco}::${g.userColor}`;
    let b = buckets.get(key);
    if (!b) {
      b = {
        eco: g.eco,
        openingName: g.openingName,
        openingFamily: g.openingFamily,
        color: g.userColor,
        gamesCount: 0,
        analyzedGamesCount: 0,
        wins: 0,
        draws: 0,
        losses: 0,
        totalUserMoves: 0,
        totalCpLoss: 0,
        totalOpening15Moves: 0,
        totalOpening15CpLoss: 0,
        inaccuracies: 0,
        mistakes: 0,
        blunders: 0,
        opening15Inaccuracies: 0,
        opening15Mistakes: 0,
        opening15Blunders: 0,
        puzzlesCount: 0,
      };
      buckets.set(key, b);
    }

    b.gamesCount++;
    if (g.userResult === "win") b.wins++;
    else if (g.userResult === "draw") b.draws++;
    else b.losses++;

    const analyzed = analyzedMap[g.id];
    if (analyzed) {
      b.analyzedGamesCount++;
      b.totalUserMoves += analyzed.userMovesCount;
      b.totalCpLoss += analyzed.acpl * analyzed.userMovesCount;
      b.totalOpening15Moves += analyzed.openingMovesCount;
      b.totalOpening15CpLoss += analyzed.openingAcpl * analyzed.openingMovesCount;
      b.inaccuracies += analyzed.inaccuracies;
      b.mistakes += analyzed.mistakes;
      b.blunders += analyzed.blunders;
      b.opening15Inaccuracies += analyzed.openingInaccuracies;
      b.opening15Mistakes += analyzed.openingMistakes;
      b.opening15Blunders += analyzed.openingBlunders;
      b.puzzlesCount += analyzed.puzzles.length;
    }
  }

  const results: OpeningAggregate[] = [];

  for (const [key, b] of buckets.entries()) {
    const acpl = b.totalUserMoves > 0 ? round1(b.totalCpLoss / b.totalUserMoves) : 0;
    const opening15Acpl =
      b.totalOpening15Moves > 0
        ? round1(b.totalOpening15CpLoss / b.totalOpening15Moves)
        : acpl;

    const inaccuraciesPer100 =
      b.totalUserMoves > 0 ? round1((b.inaccuracies / b.totalUserMoves) * 100) : 0;
    const mistakesPer100 =
      b.totalUserMoves > 0 ? round1((b.mistakes / b.totalUserMoves) * 100) : 0;
    const blundersPer100 =
      b.totalUserMoves > 0 ? round1((b.blunders / b.totalUserMoves) * 100) : 0;

    const opening15BlundersPer100 =
      b.totalOpening15Moves > 0
        ? round1((b.opening15Blunders / b.totalOpening15Moves) * 100)
        : 0;
    const opening15ErrorsPer100 =
      b.totalOpening15Moves > 0
        ? round1(
            ((b.opening15Mistakes + b.opening15Blunders) / b.totalOpening15Moves) * 100
          )
        : 0;

    const lossRate = b.gamesCount > 0 ? round1((b.losses / b.gamesCount) * 100) : 0;
    // Composite Weakness Score prioritizing opening-15 ACPL + opening-15 blunders + frequency weight
    const volumeFactor = Math.log2(b.analyzedGamesCount + 1.5);
    const weaknessScore =
      b.analyzedGamesCount > 0
        ? round1(
            (opening15Acpl * 0.65 +
              opening15BlundersPer100 * 4.5 +
              opening15ErrorsPer100 * 1.8 +
              lossRate * 0.25) *
              volumeFactor
          )
        : 0;

    results.push({
      key,
      eco: b.eco,
      openingName: b.openingName,
      openingFamily: b.openingFamily,
      color: b.color,
      gamesCount: b.gamesCount,
      analyzedGamesCount: b.analyzedGamesCount,
      wins: b.wins,
      draws: b.draws,
      losses: b.losses,
      winRate: b.gamesCount > 0 ? round1((b.wins / b.gamesCount) * 100) : 0,
      drawRate: b.gamesCount > 0 ? round1((b.draws / b.gamesCount) * 100) : 0,
      lossRate,
      acpl,
      opening15Acpl,
      totalUserMoves: b.totalUserMoves,
      totalOpening15Moves: b.totalOpening15Moves,
      inaccuraciesPer100,
      mistakesPer100,
      blundersPer100,
      opening15BlundersPer100,
      opening15ErrorsPer100,
      weaknessScore,
      puzzlesCount: b.puzzlesCount,
    });
  }

  results.sort((a, b) => b.gamesCount - a.gamesCount || b.acpl - a.acpl);
  return results;
}

export function computeTopWeaknesses(aggregates: OpeningAggregate[]): WeaknessInsight[] {
  const analyzed = aggregates.filter((o) => o.analyzedGamesCount > 0);
  if (analyzed.length === 0) return [];

  // Prefer openings with at least 2 analyzed games when available
  const multiGame = analyzed.filter((o) => o.analyzedGamesCount >= 2);
  const pool = multiGame.length >= 3 ? multiGame : analyzed;

  const sorted = [...pool].sort(
    (a, b) =>
      b.weaknessScore - a.weaknessScore ||
      b.opening15Acpl - a.opening15Acpl ||
      b.opening15BlundersPer100 - a.opening15BlundersPer100
  );

  return sorted.slice(0, 3).map((opening, idx) => {
    const rank = (idx + 1) as 1 | 2 | 3;
    let severityLabel: "Crítico" | "Alto" | "Atenção" = "Atenção";
    if (opening.opening15Acpl >= 75 || opening.opening15BlundersPer100 >= 12) {
      severityLabel = "Crítico";
    } else if (opening.opening15Acpl >= 48 || opening.opening15BlundersPer100 >= 6) {
      severityLabel = "Alto";
    }

    const parts: string[] = [];
    parts.push(`ACPL de ${opening.opening15Acpl} cp nos 15 primeiros lances`);
    if (opening.opening15BlundersPer100 > 0) {
      parts.push(`${opening.opening15BlundersPer100} blunders/100 lances na abertura`);
    } else if (opening.blundersPer100 > 0) {
      parts.push(`${opening.blundersPer100} blunders/100 lances no geral`);
    }
    if (opening.lossRate >= 50) {
      parts.push(`${opening.lossRate}% de derrotas`);
    }

    return {
      opening,
      rank,
      reason: parts.join(" • "),
      severityLabel,
    };
  });
}

export function collectAllPuzzles(
  rawGames: RawChessGame[],
  analyzedMap: Record<string, AnalyzedGame>
): TacticalPuzzle[] {
  // Group puzzles by game so consecutive challenges always rotate across different games
  const bucketsByGame = new Map<string, TacticalPuzzle[]>();

  for (const g of rawGames) {
    const analyzed = analyzedMap[g.id];
    if (analyzed?.puzzles?.length) {
      const sortedGamePuzzles = [...analyzed.puzzles].sort(
        (a, b) => b.cpLoss - a.cpLoss || a.ply - b.ply
      );
      bucketsByGame.set(g.id, sortedGamePuzzles);
    }
  }

  // Order games by their worst blunder (then most recent game)
  const gameQueues = Array.from(bucketsByGame.values()).sort(
    (a, b) => b[0].cpLoss - a[0].cpLoss || b[0].endTime - a[0].endTime
  );

  // Round-robin interleave: 1st puzzle from every game, then 2nd from every game, etc.
  const interleaved: TacticalPuzzle[] = [];
  let round = 0;
  let added = true;
  while (added) {
    added = false;
    for (const queue of gameQueues) {
      if (round < queue.length) {
        interleaved.push(queue[round]);
        added = true;
      }
    }
    round++;
  }

  return interleaved;
}
