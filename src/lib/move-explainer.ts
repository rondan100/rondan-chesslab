import { Chess, type Color, type Move, type PieceSymbol, type Square } from "chess.js";

export interface ExplainedPvStep {
  plyIndex: number; // 0-based index in solutionUci
  moveNumber: number;
  side: "white" | "black";
  isUserMove: boolean;
  san: string;
  uci: string;
  tag: string; // Short tactical label, e.g. "Xeque + Garfo", "Sacrifício", "Defesa Forçada"
  idea: string; // Concise human explanation in PT-BR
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
 * Returns all enemy squares directly attacked by the piece standing on `sq`
 * in the given board state (pure geometric attack ray/offset check).
 */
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
    if (!occ) return true; // empty -> ray can continue
    if (occ.color === enemyColor) {
      targets.push(t);
    }
    return false; // blocked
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

/**
 * Checks whether a sliding piece on `sq` creates a pin or skewer against a
 * higher-value enemy piece (King, Queen, or Rook).
 */
function detectPinOrSkewer(
  board: Chess,
  sq: Square,
  moverColor: Color
): { frontType: PieceSymbol; frontSq: Square; backType: PieceSymbol; backSq: Square } | null {
  const piece = board.get(sq);
  if (!piece || (piece.type !== "b" && piece.type !== "r" && piece.type !== "q")) {
    return null;
  }

  const enemyColor: Color = moverColor === "w" ? "b" : "w";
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

function explainSinglePly(params: {
  boardBefore: Chess;
  boardAfter: Chess;
  move: Move;
  prevMove: Move | null;
  nextMove: Move | null;
  nextFriendlyMove: Move | null;
  isUserMove: boolean;
}): { tag: string; idea: string } {
  const { boardBefore, boardAfter, move, prevMove, nextMove, nextFriendlyMove, isUserMove } =
    params;

  const moverColor = move.color;
  const enemyColor: Color = moverColor === "w" ? "b" : "w";
  const pieceVal = PIECE_VALUES[move.piece];
  const capturedVal = move.captured ? PIECE_VALUES[move.captured] : 0;
  const wasInCheck = boardBefore.inCheck();
  const givesCheck = boardAfter.inCheck();
  const isMate = boardAfter.isCheckmate();
  const isCastle = move.flags.includes("k") || move.flags.includes("q");
  const isRecapture = Boolean(prevMove && move.captured && prevMove.to === move.to);
  const nextRecapturesHere = Boolean(
    nextMove && nextMove.captured && nextMove.to === move.to
  );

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

  // 1. Immediate Checkmate
  if (isMate) {
    return {
      tag: "Xeque-mate",
      idea: `Aplica xeque-mate com ${move.san}, encerrando a partida imediatamente.`,
    };
  }

  // 2. Promotion
  if (move.promotion) {
    const promoLabel = PIECE_NAMES[move.promotion];
    return {
      tag: "Promoção",
      idea: `Promove o peão a ${promoLabel} em ${move.to}${
        givesCheck ? " com xeque" : ""
      }, decidindo a vantagem material.`,
    };
  }

  // 3. Forced response when currently in check
  if (wasInCheck) {
    if (move.captured && prevMove && move.to === prevMove.to) {
      return {
        tag: "Resposta forçada",
        idea: `Elimina ${PIECE_ARTICLES[move.captured]} que dava xeque em ${move.to} para sair do ataque.`,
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
      idea: `Resposta forçada ao xeque: interpõe ${PIECE_ARTICLES[move.piece]} em ${move.to} para proteger o rei.`,
    };
  }

  // 4. Tactical sacrifice (capturing lower-value piece or moving into recapture)
  if (
    move.captured &&
    pieceVal > capturedVal + 1 &&
    nextRecapturesHere &&
    isUserMove
  ) {
    const kingTarget = nonKingHighTargets.find((t) => t.type === "q" || t.type === "r");
    return {
      tag: "Sacrifício tático",
      idea: `Sacrifica ${PIECE_ARTICLES[move.piece]} em ${move.to} (${
        givesCheck ? "com xeque" : "atacando a posição do rei"
      }) para atrair a defesa adversária${
        kingTarget ? ` e ameaçar ${PIECE_ARTICLES[kingTarget.type]} em ${kingTarget.square}` : ""
      }.`,
    };
  }

  // 5. Check + Fork / Discovered check / Check with capture
  if (givesCheck) {
    const forkTarget = nonKingHighTargets[0] ?? overloadedTarget ?? nonKingPieceTargets[0];
    if (directChecksKing && forkTarget) {
      return {
        tag: "Xeque + Garfo",
        idea: `Dá xeque em ${move.to} e ataca simultaneamente ${PIECE_ARTICLES[forkTarget.type]} em ${forkTarget.square}, ganhando tempo ou material.`,
      };
    }
    if (!directChecksKing) {
      return {
        tag: "Xeque descoberto",
        idea: `Xeque descoberto! Ao mover ${PIECE_ARTICLES[move.piece]} para ${move.to}, libera o ataque de uma peça atrás sobre o rei.`,
      };
    }
    if (move.captured) {
      return {
        tag: "Captura com xeque",
        idea: `Captura ${PIECE_ARTICLES[move.captured]} em ${move.to} com xeque, mantendo a iniciativa sem dar tempo de resposta ao oponente.`,
      };
    }
    return {
      tag: "Xeque tático",
      idea: `Dá xeque em ${move.to}, forçando o movimento do rei e mantendo a pressão na variante.`,
    };
  }

  // 6. Castling
  if (isCastle) {
    return {
      tag: "Roque",
      idea: `Protege o rei com o roque ${
        move.flags.includes("k") ? "pequeno" : "grande"
      } e traz a torre para o jogo.`,
    };
  }

  // 7. Fork / Double attack (2+ valuable or undefended targets)
  if (nonKingHighTargets.length >= 2) {
    const [t1, t2] = nonKingHighTargets;
    return {
      tag: "Ataque duplo",
      idea: `Garfo em ${move.to}: ameaça simultaneamente ${PIECE_ARTICLES[t1.type]} em ${t1.square} e ${PIECE_ARTICLES[t2.type]} em ${t2.square}.`,
    };
  }

  // 8. Captures (recapture, winning material, or trade)
  if (move.captured) {
    const capturedArt = PIECE_ARTICLES[move.captured];
    if (isRecapture) {
      return {
        tag: isUserMove ? "Recaptura" : "Resposta forçada",
        idea: `Recaptura ${capturedArt} em ${move.to} para responder à troca anterior${
          !isUserMove ? " (melhor defesa do oponente)" : ""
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
        } em ${move.to}, ganhando material limpo.`,
      };
    }
    if (capturedVal === pieceVal) {
      return {
        tag: "Troca favorável",
        idea: `Troca em ${move.to} eliminando ${capturedArt} adversári${
          move.captured === "r" || move.captured === "q" ? "a" : "o"
        } e abrindo caminho para a continuação.`,
      };
    }
    return {
      tag: "Captura tática",
      idea: `Captura ${capturedArt} em ${move.to}${
        nextRecapturesHere ? ", forçando a recaptura e desviando a defesa" : ", enfraquecendo a estrutura adversária"
      }.`,
    };
  }

  // 9. Pin / Skewer
  if (pin) {
    return {
      tag: "Cravada",
      idea: `Crava ${PIECE_ARTICLES[pin.frontType]} em ${pin.frontSq} contra ${PIECE_ARTICLES[pin.backType]} em ${pin.backSq}, imobilizando a peça defensora.`,
    };
  }

  // 10. Direct threat on Queen / Rook / undefended or overloaded piece
  if (overloadedTarget) {
    return {
      tag: "Sobrecarga",
      idea: `Aumenta a pressão sobre ${PIECE_ARTICLES[overloadedTarget.type]} em ${overloadedTarget.square} (mais atacantes que defensores), ameaçando ganho material.`,
    };
  }
  if (nonKingHighTargets.length === 1) {
    const t = nonKingHighTargets[0];
    return {
      tag: "Ameaça direta",
      idea: `Ataca ${PIECE_ARTICLES[t.type]} em ${t.square}, ganhando tempo e forçando concessões defensivas.`,
    };
  }

  // 11. Escaping an attack on `from`
  if (boardBefore.isAttacked(move.from, enemyColor) && pieceVal >= 3) {
    return {
      tag: "Defesa ativa",
      idea: `Retira ${PIECE_ARTICLES[move.piece]} que estava sob ataque em ${move.from}, reposicionando com segurança em ${move.to}.`,
    };
  }

  // 12. Supports next friendly move in PV (e.g., 8. Nc3 piling onto d5)
  if (nextFriendlyMove) {
    const destAttacked = attackedAfter.find((t) => t.square === nextFriendlyMove.to);
    if (destAttacked) {
      return {
        tag: "Pressão tática",
        idea: `Aumenta a pressão sobre ${nextFriendlyMove.to}, preparando ${nextFriendlyMove.san} no lance seguinte.`,
      };
    }
  }

  // 13. Positional / Strategic concrete motifs
  const targetRank = Number.parseInt(move.to[1], 10);
  if (move.piece === "p") {
    if (
      (moverColor === "w" && targetRank >= 6) ||
      (moverColor === "b" && targetRank <= 3)
    ) {
      return {
        tag: "Avanço decisivo",
        idea: `Avança o peão para ${move.to}, ganhando espaço e criando ameaça de promoção.`,
      };
    }
    if (["d4", "d5", "e4", "e5", "c4", "c5"].includes(move.to)) {
      return {
        tag: "Ruptura central",
        idea: `Disputa o centro com ${move.san}, abrindo linhas e ativando as peças.`,
      };
    }
    return {
      tag: "Estrutura",
      idea: `Avança o peão para ${move.to} para ganhar espaço e restringir as casas do adversário.`,
    };
  }

  if (move.piece === "r") {
    if (
      (moverColor === "w" && targetRank === 7) ||
      (moverColor === "b" && targetRank === 2)
    ) {
      return {
        tag: "Invasão na 7ª",
        idea: `Invade a fileira decisiva com a torre em ${move.to}, pressionando peões e o rei adversário.`,
      };
    }
    return {
      tag: "Ativação de torre",
      idea: `Centraliza/ativa a torre na coluna ${move.to[0]} em ${move.to}, assumindo controle de linhas abertas.`,
    };
  }

  if (
    (move.piece === "n" || move.piece === "b") &&
    ((moverColor === "w" && move.from[1] === "1") ||
      (moverColor === "b" && move.from[1] === "8"))
  ) {
    return {
      tag: "Desenvolvimento",
      idea: `Desenvolve ${PIECE_ARTICLES[move.piece]} para ${move.to}, trazendo mais peças para o ataque/controle central.`,
    };
  }

  if (move.piece === "k") {
    return {
      tag: "Segurança do rei",
      idea: `Reposiciona o rei em ${move.to} para evitar temas táticos e melhorar a defesa.`,
    };
  }

  return {
    tag: isUserMove ? "Lance preciso" : "Melhor defesa",
    idea: `Reposiciona ${PIECE_ARTICLES[move.piece]} de ${move.from} para ${move.to}, otimizando a coordenação na linha principal.`,
  };
}

export function explainPrincipalVariation(params: {
  fen: string;
  solutionUci: string[];
  startMoveNumber: number;
  userColor: "white" | "black";
}): ExplainedPvStep[] {
  const { fen, solutionUci, startMoveNumber, userColor } = params;
  const board = new Chess(fen);
  const snapshots: { boardBefore: Chess; boardAfter: Chess; move: Move }[] = [];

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
      snapshots.push({ boardBefore, boardAfter, move });
    } catch {
      break;
    }
  }

  const userColorShort: Color = userColor === "white" ? "w" : "b";

  return snapshots.map((snap, idx) => {
    const side: "white" | "black" = snap.move.color === "w" ? "white" : "black";
    const isUserMove = snap.move.color === userColorShort;
    const prevMove = idx > 0 ? snapshots[idx - 1].move : null;
    const nextMove = idx + 1 < snapshots.length ? snapshots[idx + 1].move : null;
    const nextFriendlyMove =
      idx + 2 < snapshots.length ? snapshots[idx + 2].move : null;

    // Derive full move number from boardBefore FEN
    const fenParts = snap.boardBefore.fen().split(" ");
    const parsedMoveNum = Number.parseInt(fenParts[5] || "", 10);
    const moveNumber = Number.isNaN(parsedMoveNum)
      ? startMoveNumber + Math.floor(idx / 2)
      : parsedMoveNum;

    const { tag, idea } = explainSinglePly({
      boardBefore: snap.boardBefore,
      boardAfter: snap.boardAfter,
      move: snap.move,
      prevMove,
      nextMove,
      nextFriendlyMove,
      isUserMove,
    });

    return {
      plyIndex: idx,
      moveNumber,
      side,
      isUserMove,
      san: snap.move.san,
      uci: `${snap.move.from}${snap.move.to}${snap.move.promotion ?? ""}`,
      tag,
      idea,
    };
  });
}
