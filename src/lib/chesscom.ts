import type {
  ChessComFetchResponse,
  ChessComProfile,
  ChessTimeClass,
  GameResult,
  PeriodMonths,
  PlayerColor,
  RawChessGame,
  TimeClassFilter,
} from "@/types/chess";
import { resolveOpeningInfo } from "./eco-catalog";

const CHESSCOM_HEADERS = {
  "User-Agent": "RondanChessLab/1.0 (https://github.com/rondann/rondan-chesslab)",
  Accept: "application/json",
};

interface ChessComApiGame {
  url?: string;
  pgn?: string;
  time_control?: string;
  end_time?: number;
  rated?: boolean;
  time_class?: string;
  rules?: string;
  eco?: string;
  accuracies?: {
    white?: number;
    black?: number;
  };
  white?: {
    username?: string;
    rating?: number;
    result?: string;
  };
  black?: {
    username?: string;
    rating?: number;
    result?: string;
  };
}

function extractPgnHeader(pgn: string, headerName: string): string | undefined {
  const regex = new RegExp(`\\[${headerName}\\s+"([^"]*)"\\]`);
  const match = pgn.match(regex);
  return match?.[1];
}

function countMovesInPgn(pgn: string): number {
  const body = pgn
    .replace(/\[[^\]]*\]\s*/g, "")
    .replace(/\{[^}]*\}/g, "")
    .replace(/\([^)]*\)/g, "")
    .replace(/\$\d+/g, "")
    .trim();

  const moveNums = body.match(/\b(\d+)\./g);
  if (!moveNums || moveNums.length === 0) return 0;
  const last = moveNums[moveNums.length - 1];
  return Number.parseInt(last.replace(".", ""), 10) || 0;
}

function mapChessComResult(resultCode: string): GameResult {
  const code = (resultCode || "").toLowerCase();
  if (code === "win") return "win";
  if (
    code === "agreed" ||
    code === "repetition" ||
    code === "stalemate" ||
    code === "insufficient" ||
    code === "50move" ||
    code === "timevsinsufficient"
  ) {
    return "draw";
  }
  return "loss";
}

function normalizeTimeClass(tc?: string): ChessTimeClass {
  if (tc === "rapid" || tc === "blitz" || tc === "bullet" || tc === "daily") {
    return tc;
  }
  return "rapid";
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 12000): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: CHESSCOM_HEADERS,
      signal: controller.signal,
      next: { revalidate: 300 },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchChessComProfile(username: string): Promise<ChessComProfile | null> {
  const cleanUser = username.trim().toLowerCase();
  const [profileData, statsData] = await Promise.all([
    fetchJsonWithTimeout<{
      username?: string;
      name?: string;
      avatar?: string;
      title?: string;
      country?: string;
      url?: string;
    }>(`https://api.chess.com/pub/player/${encodeURIComponent(cleanUser)}`),
    fetchJsonWithTimeout<{
      chess_rapid?: { last?: { rating?: number } };
      chess_blitz?: { last?: { rating?: number } };
      chess_bullet?: { last?: { rating?: number } };
    }>(`https://api.chess.com/pub/player/${encodeURIComponent(cleanUser)}/stats`),
  ]);

  if (!profileData) return null;

  return {
    username: profileData.username || username,
    name: profileData.name,
    avatar: profileData.avatar,
    title: profileData.title,
    country: profileData.country?.split("/").pop(),
    url: profileData.url,
    ratings: {
      rapid: statsData?.chess_rapid?.last?.rating,
      blitz: statsData?.chess_blitz?.last?.rating,
      bullet: statsData?.chess_bullet?.last?.rating,
    },
  };
}

export async function fetchChessComGames(params: {
  username: string;
  months: PeriodMonths;
  timeClass: TimeClassFilter;
  maxGames?: number;
}): Promise<ChessComFetchResponse> {
  const username = params.username.trim();
  const cleanUser = username.toLowerCase();
  const maxGames = Math.min(Math.max(params.maxGames ?? 60, 5), 200);

  const [profile, archivesData] = await Promise.all([
    fetchChessComProfile(cleanUser),
    fetchJsonWithTimeout<{ archives?: string[] }>(
      `https://api.chess.com/pub/player/${encodeURIComponent(cleanUser)}/games/archives`
    ),
  ]);

  if (!archivesData || !Array.isArray(archivesData.archives)) {
    throw new Error(
      `Não foi possível encontrar o jogador "${username}" ou acessar os arquivos na API do Chess.com.`
    );
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const cutoffSec = nowSec - params.months * 31 * 24 * 60 * 60;

  // Select archives covering the last N months (grab months + 1 archive buckets from the end)
  const targetArchiveUrls = archivesData.archives
    .slice(-(params.months + 1))
    .reverse();

  const archiveResults = await Promise.all(
    targetArchiveUrls.map((url) =>
      fetchJsonWithTimeout<{ games?: ChessComApiGame[] }>(url, 15000)
    )
  );

  const normalizedGames: RawChessGame[] = [];

  for (const archive of archiveResults) {
    if (!archive?.games) continue;
    for (const g of archive.games) {
      if (!g.pgn || !g.url || !g.end_time) continue;
      if (g.rules && g.rules !== "chess") continue;
      if (g.end_time < cutoffSec) continue;

      const tc = normalizeTimeClass(g.time_class);
      if (tc === "daily") continue;
      if (params.timeClass !== "all" && tc !== params.timeClass) continue;

      const whiteUser = g.white?.username || "";
      const blackUser = g.black?.username || "";
      const isWhite = whiteUser.toLowerCase() === cleanUser;
      const isBlack = blackUser.toLowerCase() === cleanUser;
      if (!isWhite && !isBlack) continue;

      const userColor: PlayerColor = isWhite ? "white" : "black";
      const userObj = isWhite ? g.white! : g.black!;
      const oppObj = isWhite ? g.black! : g.white!;

      const eco = extractPgnHeader(g.pgn, "ECO") || "A00";
      const ecoUrl = extractPgnHeader(g.pgn, "ECOUrl") || g.eco;
      const openingInfo = resolveOpeningInfo(eco, ecoUrl);
      const moveCount = countMovesInPgn(g.pgn);

      // Ignore aborted / ultra-short games (< 4 full moves)
      if (moveCount < 4) continue;

      normalizedGames.push({
        id: g.url,
        url: g.url,
        pgn: g.pgn,
        endTime: g.end_time,
        timeClass: tc,
        timeControl: g.time_control || "",
        rated: Boolean(g.rated),
        rules: g.rules || "chess",
        white: {
          username: whiteUser,
          rating: g.white?.rating ?? 0,
          result: g.white?.result || "",
        },
        black: {
          username: blackUser,
          rating: g.black?.rating ?? 0,
          result: g.black?.result || "",
        },
        userColor,
        userResult: mapChessComResult(userObj.result || ""),
        opponentUsername: oppObj.username || "Desconhecido",
        opponentRating: oppObj.rating ?? 0,
        userRating: userObj.rating ?? 0,
        eco,
        ecoUrl,
        openingName: openingInfo.name,
        openingFamily: openingInfo.family,
        moveCount,
        chessComAccuracy: isWhite ? g.accuracies?.white : g.accuracies?.black,
      });
    }
  }

  // Sort newest first
  normalizedGames.sort((a, b) => b.endTime - a.endTime);

  return {
    username: profile?.username || username,
    profile,
    months: params.months,
    timeClass: params.timeClass,
    archivesScanned: targetArchiveUrls.length,
    totalMatchingGames: normalizedGames.length,
    games: normalizedGames.slice(0, maxGames),
    fetchedAt: Date.now(),
  };
}
