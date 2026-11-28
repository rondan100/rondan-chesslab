"use client";

import React from "react";
import {
  Activity,
  Award,
  Crosshair,
  AlertOctagon,
  Swords,
  Brain,
} from "lucide-react";
import type { OverallSummary } from "@/lib/analytics";

interface SummaryCardsProps {
  summary: OverallSummary;
  solvedCount: number;
  onJumpToTrainer: () => void;
}

export function SummaryCards({
  summary,
  solvedCount,
  onJumpToTrainer,
}: SummaryCardsProps) {
  const hasAnalysis = summary.analyzedGames > 0;

  return (
    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-5">
      {/* Games & Record */}
      <div className="rounded-2xl border border-slate-800/80 bg-[#101620] p-4">
        <div className="flex items-center justify-between text-xs font-medium text-slate-400">
          <span>Partidas no Recorte</span>
          <Swords className="h-4 w-4 text-slate-500" />
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="font-mono-chess text-2xl font-bold text-slate-100">
            {summary.totalGames}
          </span>
          <span className="text-xs font-medium text-emerald-400">
            {summary.winRate}% vitórias
          </span>
        </div>
        <div className="mt-2 flex items-center gap-2 font-mono-chess text-[11px]">
          <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-emerald-300">
            {summary.wins}V
          </span>
          <span className="rounded bg-slate-700/60 px-1.5 py-0.5 text-slate-300">
            {summary.draws}E
          </span>
          <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-rose-300">
            {summary.losses}D
          </span>
        </div>
      </div>

      {/* ACPL */}
      <div className="rounded-2xl border border-slate-800/80 bg-[#101620] p-4">
        <div className="flex items-center justify-between text-xs font-medium text-slate-400">
          <span>ACPL Médio</span>
          <Activity className="h-4 w-4 text-cyan-400" />
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="font-mono-chess text-2xl font-bold text-slate-100">
            {hasAnalysis ? summary.overallAcpl : "—"}
          </span>
          <span className="text-xs text-slate-400">cp/lance</span>
        </div>
        <p className="mt-2 text-xs text-slate-400">
          Primeiros 15 lances:{" "}
          <span className="font-mono-chess font-semibold text-cyan-300">
            {hasAnalysis ? `${summary.overallOpening15Acpl} cp` : "aguardando"}
          </span>
        </p>
      </div>

      {/* Accuracy */}
      <div className="rounded-2xl border border-slate-800/80 bg-[#101620] p-4">
        <div className="flex items-center justify-between text-xs font-medium text-slate-400">
          <span>Precisão Estimada</span>
          <Award className="h-4 w-4 text-emerald-400" />
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="font-mono-chess text-2xl font-bold text-emerald-300">
            {hasAnalysis ? `${summary.overallAccuracy}%` : "—"}
          </span>
        </div>
        <p className="mt-2 text-xs text-slate-400">
          Base:{" "}
          <span className="font-mono-chess text-slate-200">
            {summary.totalUserMoves}
          </span>{" "}
          lances avaliados
        </p>
      </div>

      {/* Error rates per 100 moves */}
      <div className="rounded-2xl border border-slate-800/80 bg-[#101620] p-4">
        <div className="flex items-center justify-between text-xs font-medium text-slate-400">
          <span>Erros / 100 Lances</span>
          <AlertOctagon className="h-4 w-4 text-rose-400" />
        </div>
        <div className="mt-2 grid grid-cols-3 gap-1.5 font-mono-chess">
          <div className="rounded-lg bg-amber-500/10 px-2 py-1 text-center">
            <div className="text-sm font-bold text-amber-300">
              {hasAnalysis ? summary.inaccuraciesPer100 : "—"}
            </div>
            <div className="text-[10px] text-amber-400/80">Inacc.</div>
          </div>
          <div className="rounded-lg bg-orange-500/10 px-2 py-1 text-center">
            <div className="text-sm font-bold text-orange-300">
              {hasAnalysis ? summary.mistakesPer100 : "—"}
            </div>
            <div className="text-[10px] text-orange-400/80">Mist.</div>
          </div>
          <div className="rounded-lg bg-rose-500/10 px-2 py-1 text-center">
            <div className="text-sm font-bold text-rose-300">
              {hasAnalysis ? summary.blundersPer100 : "—"}
            </div>
            <div className="text-[10px] text-rose-400/80">Blund.</div>
          </div>
        </div>
      </div>

      {/* Extracted Puzzles CTA */}
      <button
        type="button"
        onClick={onJumpToTrainer}
        className="group rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-emerald-950/50 via-[#101a20] to-[#101620] p-4 text-left transition hover:border-emerald-400/60 hover:shadow-lg hover:shadow-emerald-500/10"
      >
        <div className="flex items-center justify-between text-xs font-medium text-emerald-300">
          <span>Treino ChessRiddle</span>
          <Brain className="h-4 w-4 text-emerald-400 transition group-hover:scale-110" />
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="font-mono-chess text-2xl font-bold text-white">
            {summary.totalPuzzles}
          </span>
          <span className="text-xs text-emerald-300/80">posições críticas</span>
        </div>
        <div className="mt-2 flex items-center justify-between text-xs text-slate-300">
          <span>
            Resolvidos:{" "}
            <strong className="font-mono-chess text-emerald-300">
              {solvedCount}/{summary.totalPuzzles}
            </strong>
          </span>
          <span className="inline-flex items-center gap-1 font-semibold text-emerald-400 group-hover:translate-x-0.5 transition">
            Treinar <Crosshair className="h-3.5 w-3.5" />
          </span>
        </div>
      </button>
    </div>
  );
}
