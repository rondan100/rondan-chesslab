import { Chess, type Color, type Move, type PieceSymbol, type Square } from "chess.js";

export interface ExplainedPvStep {
  plyIndex: number; // 0-based index in solutionUci
  moveNumber: number;
  side: "white" | "black";
  isUserMove: boolean;
  san: string;
  uci: string;
  tag: string;
  idea: string;
}

export interface ExplainedSolution {
  globalTheme: string;
  globalSummary: string;
  mistakeWhyFailed: string | null;
  materialOutcome: string | null;
  steps: ExplainedPvStep[];
}

export interface ExplainSolutionParams {
  fen: string;
  solutionUci: string[];
  startMoveNumber: number;
  userColor: "white" | "black";
  userMistakeSan?: string;
  userMistakeUci?: string;
  mistakeRefutationUci?: string[];
  evalBeforeWhiteCp?: number;
  evalAfterMistakeWhiteCp?: number;
  evalBestWhiteCp?: number;
  mateIn?: number | null;
}

interface ReplaySnapshot {
  boardBefore: Chess;
  boardAfter: Chess;
  move: Move;
  isUserMove: boolean;
}

interface CausalAnnotation {
  tag: string;
  idea: string;
  themeLabel?: string;
}

const PIECE_NAMES: Record<PieceSymbol, string> = {
  p: "peão",
  n: "cavalo",
  b: "bispo",
  r: "torre",
  q: "dama",
  k: "rei",
};

const PIECE_ARTICLES: Record<PieceSymbol, string> = {
  p: "o peão",
  n: "o cavalo",
  b: "o bispo",
  r: "a torre",
  q: "a dama",
  k: "o rei",
};

function fem(piece: PieceSymbol, masc: string, feminine: string): string {
  return piece === "r" || piece === "q" ? feminine : masc;
}

const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 100,
};

const FILES = "abcdefgh";

function squareToCoords(sq: string): [number, number] {
  return [FILES.indexOf(sq[0]), Number.parseInt(sq[1], 10) - 1];
}

function coordsToSquare(file: number, rank: number): Square | null {
  if (file < 0 || file > 7 || rank < 0 || rank > 7) return null;
  return `${FILES[file]}${rank + 1}` as Square;
}

/**
 * Checks whether square `mid` lies strictly on the straight/diagonal ray between `from` and `to`.
 */
function isSquareStrictlyBetween(from: Square, to: Square, mid: Square): boolean {
  const [f1, r1] = squareToCoords(from);
  const [f2, r2] = squareToCoords(to);
  const [fm, rm] = squareToCoords(mid);
  const df = f2 - f1;
  const dr = r2 - r1;
  const isStraight = df === 0 || dr === 0;
  const isDiag = Math.abs(df) === Math.abs(dr);
  if (!isStraight && !isDiag) return false;

  const stepF = Math.sign(df);
  const stepR = Math.sign(dr);
  let f = f1 + stepF;
  let r = r1 + stepR;
  while (f !== f2 || r !== r2) {
    if (f === fm && r === rm) return true;
    f += stepF;
    r += stepR;
  }
  return false;
}

/**
 * Returns whether the piece currently on `fromSq` geometrically attacks/defends `targetSq`
 * on the given board (works for both attacks on enemy pieces and defenses of friendly pieces).
 */
function pieceOnSquareControls(board: Chess, fromSq: Square, targetSq: Square): boolean {
  const piece = board.get(fromSq);
  if (!piece || fromSq === targetSq) return false;

  const [f0, r0] = squareToCoords(fromSq);
  const [ft, rt] = squareToCoords(targetSq);
  const df = ft - f0;
  const dr = rt - r0;

  if (piece.type === "p") {
    const dir = piece.color === "w" ? 1 : -1;
    return dr === dir && Math.abs(df) === 1;
  }
  if (piece.type === "n") {
    return (Math.abs(df) === 1 && Math.abs(dr) === 2) || (Math.abs(df) === 2 && Math.abs(dr) === 1);
  }
  if (piece.type === "k") {
    return Math.abs(df) <= 1 && Math.abs(dr) <= 1;
  }

  const isDiag = Math.abs(df) === Math.abs(dr);
  const isStraight = df === 0 || dr === 0;
  if (piece.type === "b" && !isDiag) return false;
  if (piece.type === "r" && !isStraight) return false;
  if (piece.type === "q" && !isDiag && !isStraight) return false;

  const stepF = Math.sign(df);
  const stepR = Math.sign(dr);
  let f = f0 + stepF;
  let r = r0 + stepR;
  while (f !== ft || r !== rt) {
    const cur = coordsToSquare(f, r);
    if (!cur) return false;
    if (board.get(cur)) return false; // blocked
    f += stepF;
    r += stepR;
  }
  return true;
}

function getAttackedEnemyPieces(
  board: Chess,
  sq: Square,
  moverColor: Color
): { square: Square; type: PieceSymbol; value: number; defended: boolean }[] {
  const piece = board.get(sq);
  if (!piece || piece.color !== moverColor) return [];

  const enemyColor: Color = moverColor === "w" ? "b" : "w";
  const [f0, r0] = squareToCoords(sq);
  const targets: Square[] = [];

  const addIfEnemy = (f: number, r: number) => {
    const t = coordsToSquare(f, r);
    if (!t) return false;
    const occ = board.get(t);
    if (!occ) return true;
    if (occ.color === enemyColor) {
      targets.push(t);
    }
    return false;
  };

  if (piece.type === "p") {
    const dir = moverColor === "w" ? 1 : -1;
    addIfEnemy(f0 - 1, r0 + dir);
    addIfEnemy(f0 + 1, r0 + dir);
  } else if (piece.type === "n") {
    const jumps = [
      [1, 2],
      [2, 1],
      [-1, 2],
      [-2, 1],
      [1, -2],
      [2, -1],
      [-1, -2],
      [-2, -1],
    ];
    for (const [df, dr] of jumps) addIfEnemy(f0 + df, r0 + dr);
  } else if (piece.type === "k") {
    for (let df = -1; df <= 1; df++) {
      for (let dr = -1; dr <= 1; dr++) {
        if (df !== 0 || dr !== 0) addIfEnemy(f0 + df, r0 + dr);
      }
    }
  } else {
    const dirs: [number, number][] = [];
    if (piece.type === "b" || piece.type === "q") {
      dirs.push([1, 1], [1, -1], [-1, 1], [-1, -1]);
    }
    if (piece.type === "r" || piece.type === "q") {
      dirs.push([1, 0], [-1, 0], [0, 1], [0, -1]);
    }
    for (const [df, dr] of dirs) {
      let f = f0 + df;
      let r = r0 + dr;
      while (f >= 0 && f <= 7 && r >= 0 && r <= 7) {
        const cont = addIfEnemy(f, r);
        if (!cont) break;
        f += df;
        r += dr;
      }
    }
  }

  return targets
    .map((targetSq) => {
      const p = board.get(targetSq)!;
      const defended = board.isAttacked(targetSq, enemyColor);
      return {
        square: targetSq,
        type: p.type,
        value: PIECE_VALUES[p.type],
        defended,
      };
    })
    .sort((a, b) => b.value - a.value);
}

function detectPinOrSkewer(
  board: Chess,
  sq: Square,
  moverColor: Color
): { frontType: PieceSymbol; frontSq: Square; backType: PieceSymbol; backSq: Square } | null {
  const piece = board.get(sq);
  if (!piece || (piece.type !== "b" && piece.type !== "r" && piece.type !== "q")) {
    return null;
  }

  const [f0, r0] = squareToCoords(sq);
  const dirs: [number, number][] = [];
  if (piece.type === "b" || piece.type === "q") {
    dirs.push([1, 1], [1, -1], [-1, 1], [-1, -1]);
  }
  if (piece.type === "r" || piece.type === "q") {
    dirs.push([1, 0], [-1, 0], [0, 1], [0, -1]);
  }

  for (const [df, dr] of dirs) {
    let f = f0 + df;
    let r = r0 + dr;
    let firstEnemy: { sq: Square; type: PieceSymbol } | null = null;

    while (f >= 0 && f <= 7 && r >= 0 && r <= 7) {
      const curSq = coordsToSquare(f, r)!;
      const occ = board.get(curSq);
      if (occ) {
        if (occ.color === moverColor) break;
        if (!firstEnemy) {
          firstEnemy = { sq: curSq, type: occ.type };
        } else {
          if (
            PIECE_VALUES[occ.type] > PIECE_VALUES[firstEnemy.type] &&
            PIECE_VALUES[occ.type] >= 5 &&
            firstEnemy.type !== "p"
          ) {
            return {
              frontType: firstEnemy.type,
              frontSq: firstEnemy.sq,
              backType: occ.type,
              backSq: curSq,
            };
          }
          break;
        }
      }
      f += df;
      r += dr;
    }
  }

  return null;
}

function computeMaterialBalance(board: Chess, perspective: Color): number {
  let score = 0;
  for (const row of board.board()) {
    for (const cell of row) {
      if (!cell || cell.type === "k") continue;
      const v = PIECE_VALUES[cell.type];
      score += cell.color === perspective ? v : -v;
    }
  }
  return score;
}

function findKingSquare(board: Chess, color: Color): Square | null {
  for (const row of board.board()) {
    for (const cell of row) {
      if (cell && cell.color === color && cell.type === "k") {
        return cell.square;
      }
    }
  }
  return null;
}

function findOverloadedOrHangingEnemyPiece(
  board: Chess,
  userColor: Color
): { square: Square; type: PieceSymbol; attackers: number; defenders: number } | null {
  const enemyColor: Color = userColor === "w" ? "b" : "w";
  let best: { square: Square; type: PieceSymbol; attackers: number; defenders: number; val: number } | null =
    null;

  for (const row of board.board()) {
    for (const cell of row) {
      if (!cell || cell.color !== enemyColor || cell.type === "k" || cell.type === "p") {
        continue;
      }
      const attackers = board.attackers(cell.square, userColor).length;
      const defenders = board.attackers(cell.square, enemyColor).length;
      if (attackers > defenders) {
        const val = PIECE_VALUES[cell.type];
        if (!best || val > best.val) {
          best = {
            square: cell.square,
            type: cell.type,
            attackers,
            defenders,
            val,
          };
        }
      }
    }
  }
  return best
    ? {
        square: best.square,
        type: best.type,
        attackers: best.attackers,
        defenders: best.defenders,
      }
    : null;
}

function describeMaterialOutcome(
  wonPieces: PieceSymbol[],
  lostPieces: PieceSymbol[],
  netDelta: number,
  endsInMate: boolean,
  mateIn?: number | null
): string | null {
  if (endsInMate) return "Xeque-mate";
  if (mateIn !== null && mateIn !== undefined && mateIn > 0) {
    return `Mate forçado em ${Math.round(mateIn)}`;
  }
  if (netDelta >= 8) return `+${netDelta} pts (ganha dama)`;
  if (netDelta >= 4 && wonPieces.includes("r") && !lostPieces.includes("r")) {
    return `+${netDelta} pts (ganha torre)`;
  }
  if (netDelta === 2 && wonPieces.includes("r") && (lostPieces.includes("n") || lostPieces.includes("b"))) {
    return "+2 pts (ganha qualidade)";
  }
  if (netDelta === 3) {
    const minor = wonPieces.find((p) => p === "n" || p === "b");
    return minor ? `+3 pts (ganha ${PIECE_NAMES[minor]})` : "+3 pts de material";
  }
  if (netDelta > 0) {
    return `+${netDelta} ${netDelta === 1 ? "peão" : "pts de material"}`;
  }
  return null;
}

interface RefutationInsight {
  refMoves: Move[];
  refSanLine: string;
  firstRefMove: Move | null;
  leadsToMate: boolean;
  materialLoss: number;
  biggestLostPiece: PieceSymbol | null;
  bestMovePreventsFirstRef: boolean;
  summaryText: string;
}

function analyzeMistakeRefutation(params: {
  boardStart: Chess;
  userColor: Color;
  userMistakeSan?: string;
  userMistakeUci?: string;
  mistakeRefutationUci?: string[];
  firstBestMove: Move | null;
  boardAfterFirstBest: Chess | null;
}): RefutationInsight | null {
  const {
    boardStart,
    userColor,
    userMistakeSan,
    userMistakeUci,
    mistakeRefutationUci,
    firstBestMove,
    boardAfterFirstBest,
  } = params;

  if (!userMistakeUci || userMistakeUci.length < 4 || !mistakeRefutationUci?.length) {
    return null;
  }

  const afterMistake = new Chess(boardStart.fen());
  let mistakeMove: Move | null = null;
  try {
    mistakeMove = afterMistake.move({
      from: userMistakeUci.slice(0, 2),
      to: userMistakeUci.slice(2, 4),
      promotion: userMistakeUci.length > 4 ? userMistakeUci[4] : undefined,
    });
  } catch {
    return null;
  }
  if (!mistakeMove) return null;

  const matBeforeRef = computeMaterialBalance(boardStart, userColor);
  const sim = new Chess(afterMistake.fen());
  const refMoves: Move[] = [];
  let biggestLostPiece: PieceSymbol | null = null;
  let biggestLostVal = 0;

  for (const uci of mistakeRefutationUci.slice(0, 4)) {
    if (!uci || uci.length < 4) break;
    try {
      const m = sim.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci.length > 4 ? uci[4] : undefined,
      });
      if (!m) break;
      refMoves.push(m);
      if (m.color !== userColor && m.captured && PIECE_VALUES[m.captured] > biggestLostVal) {
        biggestLostVal = PIECE_VALUES[m.captured];
        biggestLostPiece = m.captured;
      }
    } catch {
      break;
    }
  }

  if (refMoves.length === 0) return null;

  const firstRef = refMoves[0];
  const leadsToMate = sim.isCheckmate();
  const matAfterRef = computeMaterialBalance(sim, userColor);
  const materialLoss = Math.max(0, matBeforeRef - matAfterRef);

  // Check if the Stockfish best first move directly prevents the opponent's first refutation move
  let bestMovePreventsFirstRef = false;
  if (firstBestMove && boardAfterFirstBest) {
    const testAfterBest = new Chess(boardAfterFirstBest.fen());
    let stillLegalAndSameCapture = false;
    try {
      const altRef = testAfterBest.move({
        from: firstRef.from,
        to: firstRef.to,
        promotion: firstRef.promotion,
      });
      if (altRef && Boolean(altRef.captured) === Boolean(firstRef.captured)) {
        stillLegalAndSameCapture = true;
      }
    } catch {
      stillLegalAndSameCapture = false;
    }

    const savedTarget = Boolean(firstRef.captured && firstBestMove.from === firstRef.to);
    const eliminatedAttacker = firstBestMove.to === firstRef.from;
    const defendedTarget = Boolean(
      firstRef.captured &&
        pieceOnSquareControls(boardAfterFirstBest, firstBestMove.to, firstRef.to)
    );

    bestMovePreventsFirstRef =
      !stillLegalAndSameCapture || savedTarget || eliminatedAttacker || defendedTarget;
  }

  const refSanLine = refMoves
    .slice(0, 3)
    .map((m) => m.san)
    .join(" ");

  const mistakeLabel = userMistakeSan || mistakeMove.san;
  let consequence = "";
  if (leadsToMate) {
    consequence = "levando a xeque-mate";
  } else if (firstRef.captured && firstRef.to === mistakeMove.to) {
    consequence = `capturando ${PIECE_ARTICLES[firstRef.captured]} ${fem(
      firstRef.captured,
      "recém-movido",
      "recém-movida"
    )} em ${firstRef.to}`;
  } else if (materialLoss >= 2 && biggestLostPiece) {
    consequence = `ganhando ${PIECE_ARTICLES[biggestLostPiece]} (-${materialLoss} pts)`;
  } else if (firstRef.san.includes("+")) {
    consequence = "com xeque e forte iniciativa adversária";
  } else if (firstRef.captured) {
    consequence = `capturando ${PIECE_ARTICLES[firstRef.captured]} em ${firstRef.to}`;
  } else {
    consequence = "entregando a iniciativa decisiva ao adversário";
  }

  const summaryText = `Na partida, ${mistakeLabel} permitiu a refutação ${refSanLine} (${consequence}).`;

  return {
    refMoves,
    refSanLine,
    firstRefMove: firstRef,
    leadsToMate,
    materialLoss,
    biggestLostPiece,
    bestMovePreventsFirstRef,
    summaryText,
  };
}

/**
 * Fallback single-ply explanation when no stronger cross-ply causal motif applies.
 */
function explainSinglePlyFallback(params: {
  snap: ReplaySnapshot;
  prevMove: Move | null;
  nextMove: Move | null;
  nextFriendlyMove: Move | null;
}): { tag: string; idea: string } {
  const { snap, prevMove, nextMove, nextFriendlyMove } = params;
  const { boardBefore, boardAfter, move, isUserMove } = snap;

  const moverColor = move.color;
  const enemyColor: Color = moverColor === "w" ? "b" : "w";
  const pieceVal = PIECE_VALUES[move.piece];
  const capturedVal = move.captured ? PIECE_VALUES[move.captured] : 0;
  const wasInCheck = boardBefore.inCheck();
  const givesCheck = boardAfter.inCheck();
  const isMate = boardAfter.isCheckmate();
  const isCastle = move.flags.includes("k") || move.flags.includes("q");
  const isRecapture = Boolean(prevMove && move.captured && prevMove.to === move.to);
  const nextRecapturesHere = Boolean(nextMove && nextMove.captured && nextMove.to === move.to);

  const attackedAfter = getAttackedEnemyPieces(boardAfter, move.to, moverColor);
  const directChecksKing = attackedAfter.some((t) => t.type === "k");
  const nonKingHighTargets = attackedAfter.filter(
    (t) => t.type !== "k" && (t.value >= 5 || !t.defended || t.value > pieceVal)
  );
  const nonKingPieceTargets = attackedAfter.filter((t) => t.type !== "k" && t.value >= 3);
  const overloadedTarget = nonKingPieceTargets.find(
    (t) =>
      boardAfter.attackers(t.square, moverColor).length >
      boardAfter.attackers(t.square, enemyColor).length
  );
  const pin = detectPinOrSkewer(boardAfter, move.to, moverColor);

  if (isMate) {
    return {
      tag: "Xeque-mate",
      idea: `Aplica xeque-mate com ${move.san}, concluindo o ataque.`,
    };
  }

  if (move.promotion) {
    return {
      tag: "Promoção",
      idea: `Promove o peão a ${PIECE_NAMES[move.promotion]} em ${move.to}${
        givesCheck ? " com xeque" : ""
      }, selando a vantagem decisiva.`,
    };
  }

  if (wasInCheck) {
    if (move.captured && prevMove && move.to === prevMove.to) {
      return {
        tag: "Resposta forçada",
        idea: `Elimina ${PIECE_ARTICLES[move.captured]} que dava xeque em ${move.to}.`,
      };
    }
    if (move.piece === "k") {
      return {
        tag: "Fuga do rei",
        idea: `Resposta forçada ao xeque: desloca o rei para ${move.to}${
          move.captured ? ` capturando ${PIECE_ARTICLES[move.captured]}` : ""
        }.`,
      };
    }
    return {
      tag: "Bloqueio",
      idea: `Resposta forçada ao xeque: interpõe ${PIECE_ARTICLES[move.piece]} em ${move.to}.`,
    };
  }

  if (move.captured && pieceVal > capturedVal + 1 && nextRecapturesHere && isUserMove) {
    const bigTarget = nonKingHighTargets[0] ?? nonKingPieceTargets[0];
    return {
      tag: "Sacrifício tático",
      idea: `Sacrifica ${PIECE_ARTICLES[move.piece]} em ${move.to} para abrir a posição${
        bigTarget ? ` e criar ameaça sobre ${PIECE_ARTICLES[bigTarget.type]} em ${bigTarget.square}` : ""
      }.`,
    };
  }

  if (givesCheck) {
    const forkTarget =
      nonKingHighTargets.find((t) => t.type !== "p") ??
      overloadedTarget ??
      nonKingPieceTargets[0];
    if (directChecksKing && forkTarget && !isRecapture && !nextRecapturesHere) {
      return {
        tag: "Xeque + Garfo",
        idea: `Dá xeque em ${move.to} e ataca simultaneamente ${PIECE_ARTICLES[forkTarget.type]} em ${forkTarget.square}, ganhando tempo e material.`,
      };
    }
    if (!directChecksKing) {
      return {
        tag: "Xeque descoberto",
        idea: `Xeque descoberto ao sair de ${move.from}, mantendo o oponente sob resposta forçada.`,
      };
    }
    if (move.captured) {
      return {
        tag: "Captura com xeque",
        idea: `Captura ${PIECE_ARTICLES[move.captured]} em ${move.to} com xeque, mantendo a iniciativa da sequência.`,
      };
    }
    return {
      tag: "Xeque tático",
      idea: `Dá xeque em ${move.to} para forçar o rei adversário e manter o controle da linha.`,
    };
  }

  if (isCastle) {
    return {
      tag: "Roque",
      idea: `Protege o rei com o roque ${move.flags.includes("k") ? "pequeno" : "grande"} e ativa a torre.`,
    };
  }

  if (nonKingHighTargets.length >= 2) {
    const [t1, t2] = nonKingHighTargets;
    return {
      tag: "Ataque duplo",
      idea: `Garfo em ${move.to}: ameaça simultaneamente ${PIECE_ARTICLES[t1.type]} em ${t1.square} e ${PIECE_ARTICLES[t2.type]} em ${t2.square}.`,
    };
  }

  if (move.captured) {
    const capturedArt = PIECE_ARTICLES[move.captured];
    if (isRecapture) {
      return {
        tag: isUserMove ? "Recaptura" : "Resposta forçada",
        idea: `Recaptura ${capturedArt} em ${move.to}${
          !isUserMove ? " (melhor tentativa defensiva do adversário)" : " mantendo o controle da variante"
        }.`,
      };
    }
    if (capturedVal > pieceVal) {
      return {
        tag: "Ganho material",
        idea: `Captura ${capturedArt} em ${move.to} com peça de menor valor, conquistando vantagem material.`,
      };
    }
    if (!nextRecapturesHere && !boardBefore.isAttacked(move.to, enemyColor)) {
      return {
        tag: "Peça sem defesa",
        idea: `Captura ${capturedArt} desprotegid${
          move.captured === "r" || move.captured === "q" ? "a" : "o"
        } em ${move.to}.`,
      };
    }
    return {
      tag: "Troca tática",
      idea: `Captura ${capturedArt} em ${move.to}${
        nextRecapturesHere ? " forçando a recaptura e simplificando a favor da linha" : ""
      }.`,
    };
  }

  if (pin) {
    return {
      tag: "Cravada",
      idea: `Crava ${PIECE_ARTICLES[pin.frontType]} em ${pin.frontSq} contra ${PIECE_ARTICLES[pin.backType]} em ${pin.backSq}.`,
    };
  }

  if (overloadedTarget) {
    return {
      tag: "Sobrecarga",
      idea: `Aumenta a pressão sobre ${PIECE_ARTICLES[overloadedTarget.type]} em ${overloadedTarget.square} (mais atacantes que defensores), preparando ganho material.`,
    };
  }

  if (nonKingHighTargets.length === 1) {
    const t = nonKingHighTargets[0];
    return {
      tag: "Ameaça direta",
      idea: `Ataca ${PIECE_ARTICLES[t.type]} em ${t.square}, ganhando tempo sobre a defesa adversária.`,
    };
  }

  if (boardBefore.isAttacked(move.from, enemyColor) && pieceVal >= 3) {
    return {
      tag: "Salva peça",
      idea: `Retira ${PIECE_ARTICLES[move.piece]} que estava sob ataque em ${move.from} para a casa segura ${move.to}.`,
    };
  }

  if (nextFriendlyMove) {
    const destAttacked = attackedAfter.find((t) => t.square === nextFriendlyMove.to);
    if (destAttacked) {
      return {
        tag: "Preparação",
        idea: `Reforça o controle sobre ${nextFriendlyMove.to}, preparando ${nextFriendlyMove.san} no próximo lance.`,
      };
    }
  }

  const targetRank = Number.parseInt(move.to[1], 10);
  if (move.piece === "p") {
    if ((moverColor === "w" && targetRank >= 6) || (moverColor === "b" && targetRank <= 3)) {
      return {
        tag: "Avanço decisivo",
        idea: `Avança o peão passado para ${move.to}, aproximando a ameaça de promoção.`,
      };
    }
    if (["d4", "d5", "e4", "e5", "c4", "c5"].includes(move.to)) {
      return {
        tag: "Ruptura central",
        idea: `Quebra o centro com ${move.san} para abrir linhas a favor das suas peças.`,
      };
    }
    return {
      tag: "Controle de casas",
      idea: `Avança o peão para ${move.to}, restringindo as opções defensivas do adversário.`,
    };
  }

  if (move.piece === "r") {
    if ((moverColor === "w" && targetRank === 7) || (moverColor === "b" && targetRank === 2)) {
      return {
        tag: "Invasão na 7ª",
        idea: `Invade a fileira crítica com a torre em ${move.to}, pressionando a base adversária.`,
      };
    }
    return {
      tag: "Coluna ativa",
      idea: `Ativa a torre na coluna ${move.to[0]} em ${move.to}, assumindo iniciativa na linha.`,
    };
  }

  if (
    (move.piece === "n" || move.piece === "b") &&
    ((moverColor === "w" && move.from[1] === "1") ||
      (moverColor === "b" && move.from[1] === "8"))
  ) {
    return {
      tag: "Desenvolvimento",
      idea: `Traz ${PIECE_ARTICLES[move.piece]} para ${move.to}, conectando novas peças ao plano principal.`,
    };
  }

  if (move.piece === "k") {
    return {
      tag: "Segurança do rei",
      idea: `Move o rei para ${move.to} para sair de temas táticos e estabilizar a posição.`,
    };
  }

  return {
    tag: isUserMove ? "Lance profilático" : "Melhor defesa",
    idea: isUserMove
      ? `Reposiciona ${PIECE_ARTICLES[move.piece]} em ${move.to}, neutralizando o contrajogo e mantendo a vantagem da variante.`
      : `Reposiciona ${PIECE_ARTICLES[move.piece]} em ${move.to} como melhor resistência disponível contra a sequência.`,
  };
}

/**
 * Holistic Level-1 tactical & positional analyzer:
 * Connects every move to the global goal of the full Stockfish PV (material gain,
 * removing the defender, deflection, decoy, clearance, prophylaxis against the real mistake's refutation).
 */
export function explainPrincipalVariation(params: ExplainSolutionParams): ExplainedSolution {
  const {
    fen,
    solutionUci,
    startMoveNumber,
    userColor,
    userMistakeSan,
    userMistakeUci,
    mistakeRefutationUci,
    mateIn,
  } = params;

  const userColorShort: Color = userColor === "white" ? "w" : "b";
  const enemyColorShort: Color = userColorShort === "w" ? "b" : "w";

  const board = new Chess(fen);
  const boardStart = new Chess(fen);
  const snapshots: ReplaySnapshot[] = [];

  for (const uci of solutionUci) {
    if (!uci || uci.length < 4) break;
    const boardBefore = new Chess(board.fen());
    try {
      const move = board.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci.length > 4 ? uci[4] : undefined,
      });
      if (!move) break;
      const boardAfter = new Chess(board.fen());
      snapshots.push({
        boardBefore,
        boardAfter,
        move,
        isUserMove: move.color === userColorShort,
      });
    } catch {
      break;
    }
  }

  if (snapshots.length === 0) {
    return {
      globalTheme: "Linha Principal",
      globalSummary: "Siga a linha principal recomendada pelo Stockfish.",
      mistakeWhyFailed: null,
      materialOutcome: null,
      steps: [],
    };
  }

  const boardEnd = snapshots[snapshots.length - 1].boardAfter;

  // 1. Whole-sequence material & king-safety outcome
  const matStart = computeMaterialBalance(boardStart, userColorShort);
  const matEnd = computeMaterialBalance(boardEnd, userColorShort);
  const netMaterialDelta = matEnd - matStart;

  const wonPieces: PieceSymbol[] = [];
  const lostPieces: PieceSymbol[] = [];
  let userPromoted: PieceSymbol | null = null;

  for (const snap of snapshots) {
    if (snap.isUserMove) {
      if (snap.move.captured) wonPieces.push(snap.move.captured);
      if (snap.move.promotion) userPromoted = snap.move.promotion;
    } else if (snap.move.captured) {
      lostPieces.push(snap.move.captured);
    }
  }

  const endsInMate = boardEnd.isCheckmate();
  const enemyKingStart = findKingSquare(boardStart, enemyColorShort);
  const enemyKingEnd = findKingSquare(boardEnd, enemyColorShort);
  const enemyKingEndRank = enemyKingEnd ? Number.parseInt(enemyKingEnd[1], 10) : 0;
  const enemyKingStartRank = enemyKingStart ? Number.parseInt(enemyKingStart[1], 10) : 0;
  const enemyKingDragged = Boolean(
    enemyKingStart &&
      enemyKingEnd &&
      enemyKingStart !== enemyKingEnd &&
      (enemyKingStartRank === 8 || enemyKingStartRank === 1) &&
      enemyKingEndRank >= 3 &&
      enemyKingEndRank <= 6
  );

  const finalOverloaded = findOverloadedOrHangingEnemyPiece(boardEnd, userColorShort);
  const materialOutcome = describeMaterialOutcome(
    wonPieces,
    lostPieces,
    netMaterialDelta,
    endsInMate,
    mateIn
  );

  // 2. Analyze why the official-game mistake failed (using cached Stockfish refutation!)
  const refutation = analyzeMistakeRefutation({
    boardStart,
    userColor: userColorShort,
    userMistakeSan,
    userMistakeUci,
    mistakeRefutationUci,
    firstBestMove: snapshots[0]?.move ?? null,
    boardAfterFirstBest: snapshots[0]?.boardAfter ?? null,
  });

  // 3. Cross-ply causal annotations linking setup moves to payoff moves!
  const causalOverrides = new Map<number, CausalAnnotation>();
  let detectedGlobalTheme: string | null = null;
  let globalCausalClause: string | null = null;

  for (let i = 0; i < snapshots.length; i++) {
    const sI = snapshots[i];
    if (!sI.isUserMove) continue;

    // A) Check relationship with opponent reply (i + 1) and user follow-up (i + 2)
    if (i + 2 < snapshots.length && !snapshots[i + 1].isUserMove && snapshots[i + 2].isUserMove) {
      const sOpp = snapshots[i + 1];
      const sNext = snapshots[i + 2];
      const mI = sI.move;
      const mOpp = sOpp.move;
      const mNext = sNext.move;

      // A1. Clearance (Desobstrução): mI vacates a square that mNext uses or passes through!
      const clearedForNext =
        mNext.to === mI.from ||
        isSquareStrictlyBetween(mNext.from, mNext.to, mI.from);

      if (clearedForNext && !causalOverrides.has(i)) {
        const isDiscoveredCheck =
          sI.boardAfter.inCheck() &&
          !pieceOnSquareControls(sI.boardAfter, mI.to, findKingSquare(sI.boardAfter, enemyColorShort)!);
        const tag = isDiscoveredCheck ? "Xeque descoberto + Desobstrução" : "Desobstrução";
        causalOverrides.set(i, {
          tag,
          themeLabel: tag,
          idea: `${isDiscoveredCheck ? "Xeque descoberto! " : ""}Ao sair de ${mI.from}, libera a linha/casa para ${mNext.san} na sequência${
            mNext.captured ? ` (mirando ${mNext.to})` : ""
          }.`,
        });
        if (!detectedGlobalTheme) {
          detectedGlobalTheme = isDiscoveredCheck ? "Xeque Descoberto & Desobstrução" : "Desobstrução de Linha";
          globalCausalClause = `${mI.san} libera a linha de ${mI.from} para habilitar ${mNext.san}`;
        }
      }

      // A2. Removing the Defender (Eliminação de Defensor):
      // mI captures a piece on mI.to that defended mNext.to, and mNext then captures on mNext.to!
      if (
        mI.captured &&
        mNext.captured &&
        mI.to !== mNext.to &&
        pieceOnSquareControls(sI.boardBefore, mI.to, mNext.to) &&
        !causalOverrides.has(i)
      ) {
        causalOverrides.set(i, {
          tag: "Elimina defensor",
          themeLabel: "Eliminação de Defensor",
          idea: `Elimina ${PIECE_ARTICLES[mI.captured]} em ${mI.to} — justamente quem defendia ${mNext.to} — deixando ${PIECE_ARTICLES[mNext.captured]} vulnerável para ${mNext.san}.`,
        });
        causalOverrides.set(i + 2, {
          tag: "Conclusão tática",
          idea: `Aproveita que ${mNext.to} ficou sem defesa após ${mI.san} e captura ${PIECE_ARTICLES[mNext.captured]} em ${mNext.to}.`,
        });
        if (!detectedGlobalTheme) {
          detectedGlobalTheme = "Eliminação de Defensor";
          globalCausalClause = `${mI.san} elimina o defensor em ${mI.to} para ganhar ${PIECE_ARTICLES[mNext.captured]} em ${mNext.to} com ${mNext.san}`;
        }
      }

      // A3. Deflection (Desvio):
      // mOpp moved a piece from mOpp.from -> mOpp.to (away from mNext.to), and mOpp.from WAS defending mNext.to!
      if (
        mNext.captured &&
        mOpp.from !== mNext.to &&
        mOpp.to !== mNext.to &&
        pieceOnSquareControls(sOpp.boardBefore, mOpp.from, mNext.to) &&
        !pieceOnSquareControls(sOpp.boardAfter, mOpp.to, mNext.to) &&
        !causalOverrides.has(i)
      ) {
        causalOverrides.set(i, {
          tag: "Desvio",
          themeLabel: "Desvio de Defensor",
          idea: `Força ${PIECE_ARTICLES[mOpp.piece]} a abandonar ${mOpp.from} (${mOpp.san}), deixando ${mNext.to} sem proteção para ${mNext.san}.`,
        });
        if (!causalOverrides.has(i + 2)) {
          causalOverrides.set(i + 2, {
            tag: "Conclusão do desvio",
            idea: `Explora que ${PIECE_ARTICLES[mOpp.piece]} foi ${fem(
              mOpp.piece,
              "desviado",
              "desviada"
            )} de ${mOpp.from} e captura ${PIECE_ARTICLES[mNext.captured]} em ${mNext.to}.`,
          });
        }
        if (!detectedGlobalTheme) {
          detectedGlobalTheme = "Desvio de Defensor";
          globalCausalClause = `${mI.san} desvia ${PIECE_ARTICLES[mOpp.piece]} de ${mOpp.from} para concretizar ${mNext.san}`;
        }
      }

      // A4. Decoy / Attraction (Atração) vs. Equal-Piece Trade (Troca Forçada):
      // mI draws mOpp onto mOpp.to, and mNext directly attacks/captures mOpp.to!
      const nextHitsDecoySq =
        mNext.to === mOpp.to || pieceOnSquareControls(sNext.boardAfter, mNext.to, mOpp.to);

      if (nextHitsDecoySq && mOpp.to === mI.to && !causalOverrides.has(i)) {
        const isEqualTrade =
          mNext.to === mOpp.to &&
          Boolean(mNext.captured) &&
          PIECE_VALUES[mNext.captured!] === PIECE_VALUES[mI.piece] &&
          !mI.captured;

        if (isEqualTrade) {
          causalOverrides.set(i, {
            tag: "Troca forçada",
            themeLabel: "Simplificação / Troca",
            idea: `Propõe a troca de ${PIECE_NAMES[mI.piece]}s em ${mI.to} (${mOpp.san} ${mNext.san}) para aliviar a pressão e simplificar a posição.`,
          });
          if (!causalOverrides.has(i + 2)) {
            causalOverrides.set(i + 2, {
              tag: "Recaptura",
              idea: `Conclui a troca em ${mOpp.to} capturando ${PIECE_ARTICLES[mNext.captured!]} e estabilizando o jogo.`,
            });
          }
          if (!detectedGlobalTheme) {
            detectedGlobalTheme = "Simplificação & Defesa";
            globalCausalClause = `${mI.san} propõe a troca em ${mI.to} (${mOpp.san} ${mNext.san}) para neutralizar o ataque adversário`;
          }
        } else {
          const isSacrifice =
            PIECE_VALUES[mI.piece] > (mI.captured ? PIECE_VALUES[mI.captured] : 0) + 1 &&
            !(
              mNext.to === mOpp.to &&
              mNext.captured &&
              PIECE_VALUES[mNext.captured] >= PIECE_VALUES[mI.piece]
            );
          const mNextTargets = getAttackedEnemyPieces(sNext.boardAfter, mNext.to, userColorShort);
          const secondTarget = mNextTargets.find((t) => t.square !== mOpp.to && t.value >= 3);

          causalOverrides.set(i, {
            tag: isSacrifice ? "Sacrifício de atração" : "Atração tática",
            themeLabel: isSacrifice ? "Sacrifício de Atração" : "Tema de Atração",
            idea: `${isSacrifice ? "Sacrifica" : "Joga"} ${PIECE_ARTICLES[mI.piece]} em ${mI.to} para atrair ${PIECE_ARTICLES[mOpp.piece]} ${fem(
              mOpp.piece,
              "adversário",
              "adversária"
            )} para ${mOpp.to}, preparando ${mNext.san}${
              secondTarget ? ` (atacando também ${PIECE_ARTICLES[secondTarget.type]} em ${secondTarget.square})` : ""
            }.`,
          });
          if (mNext.to === mOpp.to && mNext.captured && !causalOverrides.has(i + 2)) {
            causalOverrides.set(i + 2, {
              tag: "Conclusão da atração",
              idea: `Captura ${PIECE_ARTICLES[mNext.captured]} que foi ${fem(
                mNext.captured,
                "atraído",
                "atraída"
              )} para ${mOpp.to}, concretizando o golpe iniciado com ${mI.san}.`,
            });
          }
          if (!detectedGlobalTheme) {
            detectedGlobalTheme = isSacrifice ? "Sacrifício de Atração" : "Atração Tática";
            globalCausalClause = `${mI.san} atrai ${PIECE_ARTICLES[mOpp.piece]} para ${mOpp.to} preparando ${mNext.san}`;
          }
        }
      }
    }

    // B) Also detect clearance across 4 plies (e.g., ply 0 clears line for ply 4, like Benoni 13...c4+ -> 15...Qxf2!)
    if (i + 4 < snapshots.length && snapshots[i + 4].isUserMove && !causalOverrides.has(i)) {
      const mI = sI.move;
      const mFar = snapshots[i + 4].move;
      if (mFar.to === mI.from || isSquareStrictlyBetween(mFar.from, mFar.to, mI.from)) {
        const isDiscoveredCheck =
          sI.boardAfter.inCheck() &&
          !pieceOnSquareControls(sI.boardAfter, mI.to, findKingSquare(sI.boardAfter, enemyColorShort)!);
        const tag = isDiscoveredCheck ? "Xeque descoberto + Desobstrução" : "Desobstrução";
        causalOverrides.set(i, {
          tag,
          themeLabel: tag,
          idea: `${isDiscoveredCheck ? "Xeque descoberto! " : ""}Abre a linha passando por ${mI.from} para preparar o golpe final ${mFar.san} no desfecho da combinação.`,
        });
        if (!detectedGlobalTheme) {
          detectedGlobalTheme = isDiscoveredCheck ? "Xeque Descoberto & Combinação" : "Desobstrução de Linha";
          globalCausalClause = `${mI.san} abre a linha por ${mI.from} para viabilizar o golpe final ${mFar.san}`;
        }
      }
    }
  }

  // C) Check if step 0 is primarily Prophylactic Defense against the official mistake's refutation!
  if (
    refutation?.bestMovePreventsFirstRef &&
    refutation.firstRefMove &&
    !causalOverrides.has(0) &&
    netMaterialDelta <= 0 &&
    !endsInMate
  ) {
    const m0 = snapshots[0].move;
    const ref0 = refutation.firstRefMove;
    const savedOwnPiece = ref0.captured && m0.from === ref0.to;
    const killedRefAttacker = m0.to === ref0.from;

    let prophIdea = `Neutraliza diretamente a ameaça adversária ${ref0.san} (que refutava ${userMistakeSan || "o lance da partida"})`;
    if (savedOwnPiece && ref0.captured) {
      prophIdea = `Salva ${PIECE_ARTICLES[ref0.captured]} em ${m0.from} (que seria capturado por ${ref0.san} após ${userMistakeSan || "o erro"}) e estabiliza a posição.`;
    } else if (killedRefAttacker) {
      prophIdea = `Elimina a peça atacante em ${ref0.from}, impedindo a refutação ${ref0.san} que ocorria após ${userMistakeSan || "o erro da partida"}.`;
    } else {
      prophIdea += ` e mantém o controle da posição.`;
    }

    causalOverrides.set(0, {
      tag: "Defesa profilática",
      themeLabel: "Defesa contra Refutação",
      idea: prophIdea,
    });
    if (!detectedGlobalTheme) {
      detectedGlobalTheme = "Defesa Profilática";
      globalCausalClause = `${m0.san} neutraliza a ameaça ${ref0.san} que refutava ${userMistakeSan || "o lance da partida"}`;
    }
  }

  // 4. Build final step-by-step explanations
  const steps: ExplainedPvStep[] = snapshots.map((snap, idx) => {
    const side: "white" | "black" = snap.move.color === "w" ? "white" : "black";
    const fenParts = snap.boardBefore.fen().split(" ");
    const parsedMoveNum = Number.parseInt(fenParts[5] || "", 10);
    const moveNumber = Number.isNaN(parsedMoveNum)
      ? startMoveNumber + Math.floor(idx / 2)
      : parsedMoveNum;

    const override = causalOverrides.get(idx);
    const { tag, idea } =
      override ??
      explainSinglePlyFallback({
        snap,
        prevMove: idx > 0 ? snapshots[idx - 1].move : null,
        nextMove: idx + 1 < snapshots.length ? snapshots[idx + 1].move : null,
        nextFriendlyMove: idx + 2 < snapshots.length ? snapshots[idx + 2].move : null,
      });

    return {
      plyIndex: idx,
      moveNumber,
      side,
      isUserMove: snap.isUserMove,
      san: snap.move.san,
      uci: `${snap.move.from}${snap.move.to}${snap.move.promotion ?? ""}`,
      tag,
      idea,
    };
  });

  // 5. Synthesize cohesive Global Theme + Global Summary connecting start -> finish
  let globalTheme = detectedGlobalTheme || "Cálculo Preciso";
  if (endsInMate) globalTheme = "Xeque-mate Forçado";
  else if (mateIn !== null && mateIn !== undefined && mateIn > 0) globalTheme = "Ataque de Mate";
  else if (userPromoted) globalTheme = "Promoção Decisiva";
  else if (!detectedGlobalTheme && netMaterialDelta >= 2) globalTheme = "Combinação de Ganho Material";
  else if (!detectedGlobalTheme && enemyKingDragged) globalTheme = "Ataque ao Rei Exposto";
  else if (!detectedGlobalTheme && finalOverloaded) globalTheme = "Pressão & Sobrecarga";
  else if (!detectedGlobalTheme && steps[0]) globalTheme = steps[0].tag;

  const firstSan = snapshots[0].move.san;
  const lastUserSnap = [...snapshots].reverse().find((s) => s.isUserMove);
  const lastUserSan = lastUserSnap?.move.san;

  const summaryParts: string[] = [];

  if (globalCausalClause) {
    summaryParts.push(`Plano global: ${globalCausalClause}`);
  } else if (endsInMate) {
    summaryParts.push(`A sequência a partir de ${firstSan} força xeque-mate com ${lastUserSan}`);
  } else if (mateIn !== null && mateIn !== undefined && mateIn > 0) {
    summaryParts.push(`Iniciando com ${firstSan}, a variante cria uma rede de mate forçado em ${Math.round(mateIn)} lances`);
  } else if (userPromoted) {
    summaryParts.push(`A linha conduz o peão à promoção em ${PIECE_NAMES[userPromoted]} a partir de ${firstSan}`);
  } else if (netMaterialDelta >= 2 && materialOutcome) {
    summaryParts.push(`A variante a partir de ${firstSan} concretiza vantagem material (${materialOutcome})`);
  } else if (enemyKingDragged && enemyKingEnd) {
    summaryParts.push(`A combinação iniciada com ${firstSan} arranca o rei adversário para a casa exposta ${enemyKingEnd}`);
  } else {
    summaryParts.push(`A linha principal começa com ${firstSan} para manter a iniciativa e a melhor coordenação`);
  }

  // Append concrete end-of-line payoff details
  const endNotes: string[] = [];
  if (netMaterialDelta > 0 && materialOutcome && !summaryParts[0].includes(materialOutcome)) {
    endNotes.push(`terminando com ${materialOutcome}`);
  }
  if (enemyKingDragged && enemyKingEnd && !summaryParts[0].includes(enemyKingEnd)) {
    endNotes.push(`deixando o rei adversário exposto em ${enemyKingEnd}`);
  }
  if (finalOverloaded) {
    const targetDesc =
      finalOverloaded.defenders === 0
        ? `${PIECE_ARTICLES[finalOverloaded.type]} em ${finalOverloaded.square} sem defesa`
        : `${PIECE_ARTICLES[finalOverloaded.type]} em ${finalOverloaded.square} ${fem(
            finalOverloaded.type,
            "sobrecarregado",
            "sobrecarregada"
          )} (${finalOverloaded.attackers} ${
            finalOverloaded.attackers === 1 ? "atacante" : "atacantes"
          } vs. ${finalOverloaded.defenders} ${
            finalOverloaded.defenders === 1 ? "defensor" : "defensores"
          })`;
    endNotes.push(`e mantendo ${targetDesc}`);
  }

  const globalSummary =
    endNotes.length > 0
      ? `${summaryParts[0]}, ${endNotes.join(", ")}.`
      : `${summaryParts[0]}.`;

  return {
    globalTheme,
    globalSummary,
    mistakeWhyFailed: refutation?.summaryText ?? null,
    materialOutcome,
    steps,
  };
}
