"use client";

import React from "react";
import { Flame, ShieldAlert, ArrowRight, Target } from "lucide-react";
import type { WeaknessInsight } from "@/types/chess";

interface TopWeaknessesCardProps {
  weaknesses: WeaknessInsight[];
  hasAnalyzedGames: boolean;
  onTrainOpening: (openingFamily: string, eco: string) => void;
}

export function TopWeaknessesCard({
  weaknesses,
  hasAnalyzedGames,
  onTrainOpening,
}: TopWeaknessesCardProps) {
  return (
    <section className="rounded-2xl border border-rose-500/25 bg-gradient-to-b from-rose-950/20 via-[#101620] to-[#101620] p-5 shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400 ring-1 ring-rose-500/30">
            <Flame className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-100">
              3 Maiores Fraquezas Detectadas
            </h2>
            <p className="text-xs text-slate-400">
              Aberturas com maior ACPL e taxa de blunders nos primeiros 15 lances
            </p>
          </div>
        </div>
        <span className="rounded-full border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-rose-300">
          Diagnóstico Automático
        </span>
      </div>

      {!hasAnalyzedGames ? (
        <div className="mt-4 flex items-center gap-3 rounded-xl border border-dashed border-slate-700/80 bg-[#0b1017] p-4 text-xs text-slate-400">
          <ShieldAlert className="h-5 w-5 shrink-0 text-amber-400" />
          <p>
            Execute a análise com <strong className="text-slate-200">Stockfish WASM</strong>{" "}
            para identificar automaticamente as 3 aberturas onde você mais perde centipawns nos
            primeiros 15 lances.
          </p>
        </div>
      ) : weaknesses.length === 0 ? (
        <p className="mt-4 text-xs text-slate-400">
          Nenhuma fraqueza crítica encontrada no conjunto analisado.
        </p>
      ) : (
        <div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-3">
          {weaknesses.map((w) => {
            const o = w.opening;
            const badgeStyle =
              w.severityLabel === "Crítico"
                ? "bg-rose-500/20 text-rose-300 ring-rose-500/40"
                : w.severityLabel === "Alto"
                ? "bg-orange-500/20 text-orange-300 ring-orange-500/40"
                : "bg-amber-500/20 text-amber-300 ring-amber-500/40";

            return (
              <div
                key={o.key}
                className="flex flex-col justify-between rounded-xl border border-slate-800/90 bg-[#0c121b] p-4 transition hover:border-rose-500/40"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-rose-500/20 font-mono-chess text-xs font-bold text-rose-300">
                        #{w.rank}
                      </span>
                      <span className="font-mono-chess rounded bg-slate-800 px-1.5 py-0.5 text-xs font-semibold text-cyan-300">
                        {o.eco}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${
                          o.color === "white"
                            ? "bg-slate-100 text-slate-900"
                            : "bg-slate-800 text-slate-200 ring-1 ring-slate-600"
                        }`}
                      >
                        {o.color === "white" ? "Brancas" : "Pretas"}
                      </span>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ring-1 ${badgeStyle}`}
                    >
                      {w.severityLabel}
                    </span>
                  </div>

                  <h3 className="mt-2.5 line-clamp-1 text-sm font-bold text-slate-100">
                    {o.openingName}
                  </h3>
                  <p className="mt-0.5 text-[11px] text-slate-400">{o.openingFamily}</p>

                  <div className="mt-3 grid grid-cols-3 gap-2 rounded-lg bg-[#090d14] p-2.5 text-center font-mono-chess">
                    <div>
                      <div className="text-sm font-bold text-rose-300">
                        {o.opening15Acpl}
                      </div>
                      <div className="text-[10px] text-slate-400">ACPL ≤15</div>
                    </div>
                    <div>
                      <div className="text-sm font-bold text-orange-300">
                        {o.opening15BlundersPer100}
                      </div>
                      <div className="text-[10px] text-slate-400">Blund/100</div>
                    </div>
                    <div>
                      <div className="text-sm font-bold text-slate-200">
                        {o.winRate}%
                      </div>
                      <div className="text-[10px] text-slate-400">Vitórias</div>
                    </div>
                  </div>

                  <p className="mt-2.5 text-xs leading-relaxed text-slate-400">
                    {w.reason}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onTrainOpening(o.openingFamily, o.eco)}
                  className="mt-3.5 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20"
                >
                  <Target className="h-3.5 w-3.5" />
                  Treinar {o.puzzlesCount > 0 ? `${o.puzzlesCount} erros` : "esta abertura"}
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
