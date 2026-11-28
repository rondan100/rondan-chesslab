"use client";

import React, { useMemo, useState } from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";
import {
  ExternalLink,
  Cpu,
  Crosshair,
  ChevronDown,
  ChevronUp,
  Clock,
  Zap,
  Flame,
  Filter,
} from "lucide-react";
import type { AnalyzedGame, RawChessGame, TacticalPuzzle } from "@/types/chess";

interface GamesExplorerProps {
  games: RawChessGame[];
  analyzedMap: Record<string, AnalyzedGame>;
  isAnalyzing: boolean;
  onAnalyzeSingleGame: (game: RawChessGame) => void;
  onOpenPuzzle: (puzzle: TacticalPuzzle) => void;
}

function formatDate(unixSec: number): string {
  try {
    return new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "2-digit",
    }).format(new Date(unixSec * 1000));
  } catch {
    return "";
  }
}

export function GamesExplorer({
  games,
  analyzedMap,
  isAnalyzing,
  onAnalyzeSingleGame,
  onOpenPuzzle,
}: GamesExplorerProps) {
  const [expandedGameId, setExpandedGameId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [onlyAnalyzed, setOnlyAnalyzed] = useState(false);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return games.filter((g) => {
      if (onlyAnalyzed && !analyzedMap[g.id]) return false;
      if (!q) return true;
      return (
        g.openingName.toLowerCase().includes(q) ||
        g.openingFamily.toLowerCase().includes(q) ||
        g.eco.toLowerCase().includes(q) ||
        g.opponentUsername.toLowerCase().includes(q)
      );
    });
  }, [games, analyzedMap, searchQuery, onlyAnalyzed]);

  if (games.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-[#101620] p-10 text-center text-sm text-slate-400">
        Nenhuma partida carregada ainda. Clique em <strong className="text-emerald-300">Importar</strong> para buscar partidas do Chess.com.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Filter bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800/80 bg-[#101620] p-3.5">
        <div className="flex flex-1 items-center gap-2">
          <Filter className="h-4 w-4 text-slate-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filtrar por oponente, ECO ou abertura (ex: Benoni, B32, Sicilian)..."
            className="w-full max-w-md rounded-lg border border-slate-800 bg-[#0a0f16] px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-emerald-500/60 focus:outline-none"
          />
        </div>
        <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-300">
          <input
            type="checkbox"
            checked={onlyAnalyzed}
            onChange={(e) => setOnlyAnalyzed(e.target.checked)}
            className="h-3.5 w-3.5 rounded border-slate-600 bg-slate-900 accent-emerald-500"
          />
          Mostrar apenas analisadas
        </label>
      </div>

      {/* Games list */}
      <div className="space-y-2.5">
        {filtered.map((game) => {
          const analyzed = analyzedMap[game.id];
          const isExpanded = expandedGameId === game.id;

          const resultBadge =
            game.userResult === "win"
              ? "bg-emerald-500/15 text-emerald-300 ring-emerald-500/30"
              : game.userResult === "draw"
              ? "bg-slate-600/25 text-slate-300 ring-slate-500/30"
              : "bg-rose-500/15 text-rose-300 ring-rose-500/30";

          const resultLabel =
            game.userResult === "win"
              ? "Vitória"
              : game.userResult === "draw"
              ? "Empate"
              : "Derrota";

          const TimeIcon =
            game.timeClass === "rapid"
              ? Clock
              : game.timeClass === "blitz"
              ? Zap
              : Flame;

          const evalChartData = analyzed
            ? analyzed.moves.map((m) => ({
                ply: m.ply,
                label: `${m.moveNumber}${m.side === "white" ? "." : "..."} ${m.san}`,
                evalPawns: Math.max(-8, Math.min(8, Math.round((m.evalWhiteCp / 100) * 10) / 10)),
              }))
            : [];

          return (
            <div
              key={game.id}
              className="overflow-hidden rounded-xl border border-slate-800/80 bg-[#101620] transition hover:border-slate-700"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 p-3.5">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <span
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ring-1 ${resultBadge}`}
                  >
                    {resultLabel}
                  </span>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-block h-2.5 w-2.5 rounded-full ${
                          game.userColor === "white"
                            ? "bg-slate-100 ring-1 ring-slate-400"
                            : "bg-slate-900 ring-1 ring-slate-400"
                        }`}
                        title={game.userColor === "white" ? "De Brancas" : "De Pretas"}
                      />
                      <span className="truncate text-sm font-semibold text-slate-100">
                        vs. {game.opponentUsername}
                      </span>
                      <span className="font-mono-chess text-xs text-slate-400">
                        ({game.opponentRating})
                      </span>
                      <span className="inline-flex items-center gap-1 rounded bg-slate-800/90 px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-slate-300">
                        <TimeIcon className="h-3 w-3 text-cyan-400" />
                        {game.timeClass}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        {formatDate(game.endTime)} • {game.moveCount} lances
                      </span>
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                      <span className="font-mono-chess rounded bg-slate-800 px-1.5 py-0.5 text-[11px] font-semibold text-cyan-300">
                        {game.eco}
                      </span>
                      <span className="truncate">{game.openingName}</span>
                    </div>
                  </div>
                </div>

                {/* Metrics & Actions */}
                <div className="flex flex-wrap items-center gap-2">
                  {analyzed ? (
                    <>
                      <div className="flex items-center gap-2 rounded-lg bg-[#0a0f16] px-2.5 py-1 font-mono-chess text-xs">
                        <span className="text-slate-400">ACPL:</span>
                        <strong
                          className={
                            analyzed.acpl >= 70
                              ? "text-rose-400"
                              : analyzed.acpl >= 45
                              ? "text-amber-300"
                              : "text-emerald-300"
                          }
                        >
                          {analyzed.acpl}
                        </strong>
                        <span className="text-slate-600">|</span>
                        <span className="text-emerald-300">{analyzed.accuracyEstimate}%</span>
                      </div>

                      <div className="flex items-center gap-1 font-mono-chess text-[11px]">
                        <span
                          className="rounded bg-amber-500/15 px-1.5 py-0.5 text-amber-300"
                          title="Inaccuracies"
                        >
                          ?! {analyzed.inaccuracies}
                        </span>
                        <span
                          className="rounded bg-orange-500/15 px-1.5 py-0.5 text-orange-300"
                          title="Mistakes"
                        >
                          ? {analyzed.mistakes}
                        </span>
                        <span
                          className="rounded bg-rose-500/15 px-1.5 py-0.5 text-rose-300"
                          title="Blunders"
                        >
                          ?? {analyzed.blunders}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setExpandedGameId(isExpanded ? null : game.id)
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/70 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
                      >
                        Detalhes
                        {isExpanded ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={isAnalyzing}
                      onClick={() => onAnalyzeSingleGame(game)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-300 transition hover:bg-cyan-500/20 disabled:opacity-40"
                    >
                      <Cpu className="h-3.5 w-3.5" />
                      Analisar
                    </button>
                  )}

                  <a
                    href={game.url}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-lg border border-slate-800 p-1.5 text-slate-400 transition hover:border-slate-600 hover:text-slate-200"
                    title="Abrir no Chess.com"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>

              {/* Expanded evaluation sparkline & critical puzzles */}
              {isExpanded && analyzed && (
                <div className="border-t border-slate-800/80 bg-[#0b1017] p-4">
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                    <div className="lg:col-span-7">
                      <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                        Curva de Avaliação Stockfish (Perspectiva das Brancas)
                      </h4>
                      <div className="h-44 w-full rounded-xl border border-slate-800/70 bg-[#090d14] p-2">
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart data={evalChartData}>
                            <XAxis dataKey="ply" hide />
                            <YAxis domain={[-8, 8]} tick={{ fill: "#64748b", fontSize: 10 }} width={28} />
                            <ReferenceLine y={0} stroke="#475569" strokeDasharray="3 3" />
                            <Tooltip
                              contentStyle={{
                                backgroundColor: "#0c121b",
                                border: "1px solid #334155",
                                borderRadius: "8px",
                                fontSize: "11px",
                              }}
                              labelFormatter={(_, payload) =>
                                payload?.[0]?.payload?.label || ""
                              }
                            />
                            <Area
                              type="monotone"
                              dataKey="evalPawns"
                              name="Eval (peões)"
                              stroke="#10b981"
                              fill="#10b981"
                              fillOpacity={0.18}
                            />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                    </div>

                    <div className="lg:col-span-5">
                      <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                        Posições Críticas Extraídas ({analyzed.puzzles.length})
                      </h4>
                      {analyzed.puzzles.length === 0 ? (
                        <p className="rounded-xl border border-slate-800 bg-[#090d14] p-3 text-xs text-slate-400">
                          Excelente partida! Nenhum erro crítico elegível (≥ 100 cp) foi detectado.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {analyzed.puzzles.map((pz) => (
                            <div
                              key={pz.id}
                              className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#090d14] p-2.5 text-xs"
                            >
                              <div>
                                <div className="flex items-center gap-1.5">
                                  <span
                                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                                      pz.severity === "blunder"
                                        ? "bg-rose-500/20 text-rose-300"
                                        : "bg-orange-500/20 text-orange-300"
                                    }`}
                                  >
                                    {pz.severity}
                                  </span>
                                  <span className="font-mono-chess font-semibold text-slate-200">
                                    Lance {pz.moveNumber}: {pz.userMistakeSan}
                                  </span>
                                </div>
                                <p className="mt-0.5 font-mono-chess text-[11px] text-slate-400">
                                  -{pz.cpLoss} cp • Linha de {pz.solutionUci.length} semi-lances
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => onOpenPuzzle(pz)}
                                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-300 ring-1 ring-emerald-500/30 hover:bg-emerald-500/25"
                              >
                                <Crosshair className="h-3 w-3" />
                                Treinar
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
