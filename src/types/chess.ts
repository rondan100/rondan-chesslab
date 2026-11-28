export type TimeClassFilter = "all" | "rapid" | "blitz" | "bullet";
export type ChessTimeClass = "rapid" | "blitz" | "bullet" | "daily";
export type PeriodMonths = 1 | 3 | 6;
export type PlayerColor = "white" | "black";
export type GameResult = "win" | "draw" | "loss";

export type MoveClassification =
  | "best"
  | "excellent"
  | "good"
  | "inaccuracy"
  | "mistake"
  | "blunder";

export interface ChessComProfile {
  username: string;
  name?: string;
  avatar?: string;
  title?: string;
  country?: string;
  url?: string;
  ratings: {
    rapid?: number;
    blitz?: number;
    bullet?: number;
  };
}

export interface RawChessGame {
  id: string;
  url: string;
  pgn: string;
  endTime: number;
  timeClass: ChessTimeClass;
  timeControl: string;
  rated: boolean;
  rules: string;
  white: {
    username: string;
    rating: number;
    result: string;
  };
  black: {
    username: string;
    rating: number;
    result: string;
  };
  userColor: PlayerColor;
  userResult: GameResult;
  opponentUsername: string;
  opponentRating: number;
  userRating: number;
  eco: string;
  ecoUrl?: string;
  openingName: string;
  openingFamily: string;
  moveCount: number;
  chessComAccuracy?: number;
}

export interface MoveAnalysis {
  ply: number;
  moveNumber: number;
  side: PlayerColor;
  isUserMove: boolean;
  san: string;
  uci: string;
  fenBefore: string;
  fenAfter: string;
  evalBeforeCp: number;
  evalAfterCp: number;
  evalWhiteCp: number;
  mateBefore: number | null;
  mateAfter: number | null;
  cpLoss: number;
  classification: MoveClassification;
  bestMoveUci: string;
  bestMoveSan: string;
  pvUci: string[];
  pvSan: string[];
}

export interface TacticalPuzzle {
  id: string;
  gameId: string;
  gameUrl: string;
  endTime: number;
  timeClass: ChessTimeClass;
  eco: string;
  openingName: string;
  openingFamily: string;
  userColor: PlayerColor;
  opponentUsername: string;
  opponentRating: number;
  moveNumber: number;
  ply: number;
  fen: string;
  blindfoldStartFen: string;
  hiddenMovesSan: string[];
  hiddenMovesUci: string[];
  userMistakeSan: string;
  userMistakeUci: string;
  cpLoss: number;
  severity: "mistake" | "blunder";
  evalBeforeWhiteCp: number;
  evalAfterMistakeWhiteCp: number;
  evalBestWhiteCp: number;
  mateIn: number | null;
  solutionUci: string[];
  solutionSan: string[];
}

export interface AnalyzedGame {
  game: RawChessGame;
  username: string;
  analyzedAt: number;
  depth: number;
  engineName: string;
  moves: MoveAnalysis[];
  userMovesCount: number;
  acpl: number;
  openingAcpl: number;
  openingMovesCount: number;
  accuracyEstimate: number;
  inaccuracies: number;
  mistakes: number;
  blunders: number;
  openingInaccuracies: number;
  openingMistakes: number;
  openingBlunders: number;
  puzzles: TacticalPuzzle[];
}

export interface OpeningAggregate {
  key: string;
  eco: string;
  openingName: string;
  openingFamily: string;
  color: PlayerColor;
  gamesCount: number;
  analyzedGamesCount: number;
  wins: number;
  draws: number;
  losses: number;
  winRate: number;
  drawRate: number;
  lossRate: number;
  acpl: number;
  opening15Acpl: number;
  totalUserMoves: number;
  totalOpening15Moves: number;
  inaccuraciesPer100: number;
  mistakesPer100: number;
  blundersPer100: number;
  opening15BlundersPer100: number;
  opening15ErrorsPer100: number;
  weaknessScore: number;
  puzzlesCount: number;
}

export interface WeaknessInsight {
  opening: OpeningAggregate;
  rank: 1 | 2 | 3;
  reason: string;
  severityLabel: "Crítico" | "Alto" | "Atenção";
}

export interface ChessComFetchResponse {
  username: string;
  profile: ChessComProfile | null;
  months: PeriodMonths;
  timeClass: TimeClassFilter;
  archivesScanned: number;
  totalMatchingGames: number;
  games: RawChessGame[];
  fetchedAt: number;
  isDemo?: boolean;
}

export interface AnalysisProgress {
  isRunning: boolean;
  totalGames: number;
  completedGames: number;
  cachedGames: number;
  currentGameLabel: string;
  currentMove: number;
  totalMovesInCurrentGame: number;
  depth: number;
  engineStatus: "idle" | "loading" | "ready" | "analyzing" | "error";
  errorMessage?: string;
}
