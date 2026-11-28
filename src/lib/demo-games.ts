import type { ChessComFetchResponse, PeriodMonths, TimeClassFilter } from "@/types/chess";

const nowSec = () => Math.floor(Date.now() / 1000);

/**
 * Curated offline fallback dataset modeled after real rapid/blitz club-level games
 * with genuine opening and tactical turning points across Benoni, Sicilian, Italian,
 * Caro-Kann and London System so users can also test Stockfish + ChessRiddle offline.
 */
export function buildDemoDataset(
  username = "rondann",
  months: PeriodMonths = 3,
  timeClass: TimeClassFilter = "all"
): ChessComFetchResponse {
  const baseTime = nowSec();
  const allDemoGames = [
    {
      id: "demo-sicilian-1",
      url: "https://www.chess.com/game/live/demo-sicilian-1",
      pgn: `[Event "Live Chess"]
[Site "Chess.com"]
[White "${username}"]
[Black "TacticalKnight88"]
[Result "0-1"]
[ECO "B32"]
[ECOUrl "https://www.chess.com/openings/Sicilian-Defense-Open"]
[TimeControl "600"]

1. e4 c5 2. Nf3 Nc6 3. d4 cxd4 4. Nxd4 e5 5. Nb5 d6 6. N1c3 a6 7. Na3 b5 8. Nd5 Nf6 9. Bg5 Be7 10. Bxf6 Bxf6 11. c3 O-O 12. Nc2 Bg5 13. Be2 f5 14. exf5 Bxf5 15. O-O Ne7 16. Nce3 Be6 17. Bg4 Bf7 18. Qd3 Nxd5 19. Nxd5 Kh8 20. Rad1 Bg6 21. Qh3 Bc2 22. Rde1 Bd2 23. Re2 Bg6 24. Rxd2 Qg5 25. Rfd1 Rf7 26. Ne3 Raf8 27. Qg3 h5 28. Be6 Qxg3 29. hxg3 Rf6 30. Rxd6 Rxf2 31. Bb3 Be4 32. R6d2 R2f6 33. Bc2 0-1`,
      endTime: baseTime - 86400 * 2,
      timeClass: "rapid" as const,
      timeControl: "600",
      rated: true,
      rules: "chess",
      white: { username, rating: 1742, result: "resigned" },
      black: { username: "TacticalKnight88", rating: 1765, result: "win" },
      userColor: "white" as const,
      userResult: "loss" as const,
      opponentUsername: "TacticalKnight88",
      opponentRating: 1765,
      userRating: 1742,
      eco: "B32",
      ecoUrl: "https://www.chess.com/openings/Sicilian-Defense-Open",
      openingName: "Sicilian Defense Open",
      openingFamily: "Defesa Siciliana",
      moveCount: 33,
    },
    {
      id: "demo-benoni-1",
      url: "https://www.chess.com/game/live/demo-benoni-1",
      pgn: `[Event "Live Chess"]
[Site "Chess.com"]
[White "PositionalMaster"]
[Black "${username}"]
[Result "1-0"]
[ECO "A65"]
[ECOUrl "https://www.chess.com/openings/Modern-Benoni-Defense"]
[TimeControl "600"]

1. d4 Nf6 2. c4 c5 3. d5 e6 4. Nc3 exd5 5. cxd5 d6 6. e4 g6 7. Bd3 Bg7 8. Nge2 O-O 9. O-O a6 10. a4 Nbd7 11. h3 Ne5 12. Bc2 Nh5 13. f4 Nc4 14. Qd3 b5 15. axb5 axb5 16. Rxa8 Qb6 17. b3 Na5 18. Nxb5 Ba6 19. Rxa6 Qxa6 20. Nec3 Rb8 21. Bd2 Bxc3 22. Nxc3 Qxd3 23. Bxd3 Nxb3 24. Rb1 1-0`,
      endTime: baseTime - 86400 * 4,
      timeClass: "rapid" as const,
      timeControl: "600",
      rated: true,
      rules: "chess",
      white: { username: "PositionalMaster", rating: 1790, result: "win" },
      black: { username, rating: 1748, result: "resigned" },
      userColor: "black" as const,
      userResult: "loss" as const,
      opponentUsername: "PositionalMaster",
      opponentRating: 1790,
      userRating: 1748,
      eco: "A65",
      ecoUrl: "https://www.chess.com/openings/Modern-Benoni-Defense",
      openingName: "Modern Benoni Defense",
      openingFamily: "Defesa Benoni",
      moveCount: 24,
    },
    {
      id: "demo-benoni-2",
      url: "https://www.chess.com/game/live/demo-benoni-2",
      pgn: `[Event "Live Chess"]
[Site "Chess.com"]
[White "D4Specialist"]
[Black "${username}"]
[Result "1-0"]
[ECO "A65"]
[ECOUrl "https://www.chess.com/openings/Modern-Benoni-Defense"]
[TimeControl "180+2"]

1. d4 Nf6 2. c4 c5 3. d5 e6 4. Nc3 exd5 5. cxd5 d6 6. e4 g6 7. f4 Bg7 8. Bb5+ Nfd7 9. a4 O-O 10. Nf3 Na6 11. O-O Nb4 12. Re1 a6 13. Bf1 Re8 14. Be3 Qc7 15. Bf2 b6 16. Qd2 Bb7 17. Rad1 Rad8 18. e5 dxe5 19. d6 Qc6 20. fxe5 Nxe5 21. Nxe5 Rxe5 22. Rxe5 Bxe5 23. Bg3 Bxg3 24. hxg3 1-0`,
      endTime: baseTime - 86400 * 6,
      timeClass: "blitz" as const,
      timeControl: "180+2",
      rated: true,
      rules: "chess",
      white: { username: "D4Specialist", rating: 1720, result: "win" },
      black: { username, rating: 1695, result: "resigned" },
      userColor: "black" as const,
      userResult: "loss" as const,
      opponentUsername: "D4Specialist",
      opponentRating: 1720,
      userRating: 1695,
      eco: "A65",
      ecoUrl: "https://www.chess.com/openings/Modern-Benoni-Defense",
      openingName: "Modern Benoni Defense",
      openingFamily: "Defesa Benoni",
      moveCount: 24,
    },
    {
      id: "demo-italian-1",
      url: "https://www.chess.com/game/live/demo-italian-1",
      pgn: `[Event "Live Chess"]
[Site "Chess.com"]
[White "${username}"]
[Black "BlitzBandit"]
[Result "1-0"]
[ECO "C54"]
[ECOUrl "https://www.chess.com/openings/Italian-Game-Giuoco-Pianissimo"]
[TimeControl "300"]

1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 5. d3 d6 6. O-O a6 7. Bb3 Ba7 8. Nbd2 O-O 9. h3 h6 10. Re1 Re8 11. Nf1 Be6 12. Ng3 Qd7 13. d4 Bxb3 14. axb3 exd4 15. cxd4 Rad8 16. Be3 d5 17. e5 Ne4 18. Nh5 Qf5 19. Nh4 Qh7 20. Qg4 Kh8 21. Nf5 Rg8 22. f3 Ng5 23. Bxg5 hxg5 24. Qxg5 Nxd4 25. Nxd4 Bxd4+ 26. Kh2 Bxb2 27. Ra4 d4 28. e6 f6 29. Qg4 Rd5 30. Nf4 Rg5 31. e7 Rxg4 32. e8=Q Rxf4 33. Qe6 1-0`,
      endTime: baseTime - 86400 * 9,
      timeClass: "blitz" as const,
      timeControl: "300",
      rated: true,
      rules: "chess",
      white: { username, rating: 1712, result: "win" },
      black: { username: "BlitzBandit", rating: 1689, result: "resigned" },
      userColor: "white" as const,
      userResult: "win" as const,
      opponentUsername: "BlitzBandit",
      opponentRating: 1689,
      userRating: 1712,
      eco: "C54",
      ecoUrl: "https://www.chess.com/openings/Italian-Game-Giuoco-Pianissimo",
      openingName: "Italian Game Giuoco Pianissimo",
      openingFamily: "Abertura Italiana",
      moveCount: 33,
    },
    {
      id: "demo-carokann-1",
      url: "https://www.chess.com/game/live/demo-carokann-1",
      pgn: `[Event "Live Chess"]
[Site "Chess.com"]
[White "SolidStructure"]
[Black "${username}"]
[Result "0-1"]
[ECO "B12"]
[ECOUrl "https://www.chess.com/openings/Caro-Kann-Defense-Advance-Variation"]
[TimeControl "600"]

1. e4 c6 2. d4 d5 3. e5 Bf5 4. Nf3 e6 5. Be2 c5 6. Be3 cxd4 7. Nxd4 Ne7 8. O-O Nbc6 9. c4 dxc4 10. Qa4 Qa5 11. Qxc4 Nxd4 12. Bxd4 Nc6 13. Bc3 Bb4 14. Bf3 O-O 15. Bxc6 Bxc3 16. Nxc3 bxc6 17. Rfe1 Rab8 18. b3 Rfd8 19. Rac1 Rd2 20. Qxc6 h6 21. Re3 Rbd8 22. h3 Qa3 23. Rce1 Qb2 24. Rf3 Qc2 25. Qc7 R8d7 26. Qc8+ Kh7 27. Qc4 R7d4 28. Qc7 R4d3 29. Rxd3 Rxd3 0-1`,
      endTime: baseTime - 86400 * 12,
      timeClass: "rapid" as const,
      timeControl: "600",
      rated: true,
      rules: "chess",
      white: { username: "SolidStructure", rating: 1730, result: "resigned" },
      black: { username, rating: 1756, result: "win" },
      userColor: "black" as const,
      userResult: "win" as const,
      opponentUsername: "SolidStructure",
      opponentRating: 1730,
      userRating: 1756,
      eco: "B12",
      ecoUrl: "https://www.chess.com/openings/Caro-Kann-Defense-Advance-Variation",
      openingName: "Caro Kann Defense Advance Variation",
      openingFamily: "Defesa Caro-Kann",
      moveCount: 29,
    },
    {
      id: "demo-london-1",
      url: "https://www.chess.com/game/live/demo-london-1",
      pgn: `[Event "Live Chess"]
[Site "Chess.com"]
[White "${username}"]
[Black "BulletShark"]
[Result "1/2-1/2"]
[ECO "D02"]
[ECOUrl "https://www.chess.com/openings/London-System"]
[TimeControl "120+1"]

1. d4 d5 2. Bf4 Nf6 3. e3 c5 4. c3 Nc6 5. Nd2 e6 6. Ngf3 Bd6 7. Bg3 O-O 8. Bd3 b6 9. Ne5 Bb7 10. f4 Ne7 11. Qf3 Nf5 12. Bf2 Be7 13. g4 Nd6 14. g5 Nfe4 15. Qh3 f6 16. Qxe6+ Kh8 17. Bxe4 dxe4 18. Ng6+ hxg6 19. Qh3+ Kg8 20. Qe6+ Kh8 21. Qh3+ Kg8 1/2-1/2`,
      endTime: baseTime - 86400 * 15,
      timeClass: "bullet" as const,
      timeControl: "120+1",
      rated: true,
      rules: "chess",
      white: { username, rating: 1620, result: "repetition" },
      black: { username: "BulletShark", rating: 1644, result: "repetition" },
      userColor: "white" as const,
      userResult: "draw" as const,
      opponentUsername: "BulletShark",
      opponentRating: 1644,
      userRating: 1620,
      eco: "D02",
      ecoUrl: "https://www.chess.com/openings/London-System",
      openingName: "London System",
      openingFamily: "Sistema Londres / Peão da Dama",
      moveCount: 21,
    },
  ];

  const filtered =
    timeClass === "all"
      ? allDemoGames
      : allDemoGames.filter((g) => g.timeClass === timeClass);

  return {
    username,
    profile: {
      username,
      name: "Modo Demo Offline",
      ratings: {
        rapid: 1756,
        blitz: 1712,
        bullet: 1620,
      },
    },
    months,
    timeClass,
    archivesScanned: months,
    totalMatchingGames: filtered.length,
    games: filtered,
    fetchedAt: Date.now(),
    isDemo: true,
  };
}
