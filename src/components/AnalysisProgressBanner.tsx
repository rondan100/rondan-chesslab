"use client";

import React from "react";
import { Cpu, Loader2, CheckCircle2, AlertTriangle } from "lucide-react";
import type { AnalysisProgress } from "@/types/chess";

interface AnalysisProgressBannerProps {
  progress: AnalysisProgress;
}

export function AnalysisProgressBanner({ progress }: AnalysisProgressBannerProps) {
  if (!progress.isRunning && progress.engineStatus !== "error") {
    return null;
  }

  const gamePct =
    progress.totalGames > 0
      ? Math.round((progress.completedGames / progress.totalGames) * 100)
      : 0;
  const movePct =
    progress.totalMovesInCurrentGame > 0
      ? Math.round((progress.currentMove / progress.totalMovesInCurrentGame) * 100)
      : 0;

  if (progress.engineStatus === "error") {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-rose-500/30 bg-rose-950/30 px-4 py-3 text-sm text-rose-200">
        <AlertTriangle className="h-5 w-5 shrink-0 text-rose-400" />
        <div>
          <p className="font-semibold">Erro no motor Stockfish WASM</p>
          <p className="text-xs text-rose-300/80">{progress.errorMessage}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-cyan-500/30 bg-gradient-to-r from-cyan-950/40 via-[#101824] to-emerald-950/30 p-4 shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          {progress.engineStatus === "loading" ? (
            <Loader2 className="h-4 w-4 animate-spin text-cyan-400" />
          ) : (
            <Cpu className="h-4 w-4 animate-pulse text-emerald-400" />
          )}
          <span className="text-sm font-semibold text-slate-100">
            {progress.engineStatus === "loading"
              ? "Inicializando Stockfish WASM em Web Worker..."
              : `Analisando partidas em segundo plano (Depth ${progress.depth})`}
          </span>
        </div>

        <div className="flex items-center gap-3 font-mono-chess text-xs text-slate-300">
          <span>
            Partida{" "}
            <strong className="text-cyan-300">
              {Math.min(progress.completedGames + 1, progress.totalGames)}/
              {progress.totalGames}
            </strong>
          </span>
          {progress.totalMovesInCurrentGame > 0 && (
            <span className="text-slate-400">
              Lance {progress.currentMove}/{progress.totalMovesInCurrentGame} ({movePct}%)
            </span>
          )}
          <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-emerald-300">
            {gamePct}%
          </span>
        </div>
      </div>

      {/* Main progress bar */}
      <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-800/90">
        <div
          className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all duration-300"
          style={{ width: `${Math.max(gamePct, 3)}%` }}
        />
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
        <span className="truncate">{progress.currentGameLabel || "Preparando fila..."}</span>
        <span className="inline-flex items-center gap-1 text-emerald-400/90">
          <CheckCircle2 className="h-3.5 w-3.5" />
          Resultados salvos automaticamente no IndexedDB
        </span>
      </div>
    </div>
  );
}
