"use client";

import React from "react";
import {
  Search,
  Cpu,
  Square,
  Trash2,
  Database,
  Clock,
  Zap,
  Flame,
  Layers,
  Sparkles,
} from "lucide-react";
import type { PeriodMonths, TimeClassFilter } from "@/types/chess";

interface ControlsBarProps {
  username: string;
  onUsernameChange: (value: string) => void;
  months: PeriodMonths;
  onMonthsChange: (value: PeriodMonths) => void;
  timeClass: TimeClassFilter;
  onTimeClassChange: (value: TimeClassFilter) => void;
  depth: number;
  onDepthChange: (value: number) => void;
  gameLimit: number;
  onGameLimitChange: (value: number) => void;
  isFetching: boolean;
  isAnalyzing: boolean;
  gamesCount: number;
  analyzedCount: number;
  cachedCount: number;
  onFetchGames: () => void;
  onStartAnalysis: () => void;
  onStopAnalysis: () => void;
  onLoadDemo: () => void;
  onClearCache: () => void;
}

const TIME_OPTIONS: { value: TimeClassFilter; label: string; icon: React.ReactNode }[] = [
  { value: "all", label: "Todos", icon: <Layers className="h-3.5 w-3.5" /> },
  { value: "rapid", label: "Rapid", icon: <Clock className="h-3.5 w-3.5" /> },
  { value: "blitz", label: "Blitz", icon: <Zap className="h-3.5 w-3.5" /> },
  { value: "bullet", label: "Bullet", icon: <Flame className="h-3.5 w-3.5" /> },
];

const PERIOD_OPTIONS: { value: PeriodMonths; label: string }[] = [
  { value: 1, label: "1 mês" },
  { value: 3, label: "3 meses" },
  { value: 6, label: "6 meses" },
];

export function ControlsBar({
  username,
  onUsernameChange,
  months,
  onMonthsChange,
  timeClass,
  onTimeClassChange,
  depth,
  onDepthChange,
  gameLimit,
  onGameLimitChange,
  isFetching,
  isAnalyzing,
  gamesCount,
  analyzedCount,
  cachedCount,
  onFetchGames,
  onStartAnalysis,
  onStopAnalysis,
  onLoadDemo,
  onClearCache,
}: ControlsBarProps) {
  const pendingCount = Math.max(0, gamesCount - analyzedCount);

  return (
    <section className="rounded-2xl border border-slate-800/90 bg-[#101620]/95 p-4 shadow-xl shadow-black/30 backdrop-blur">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onFetchGames();
        }}
        className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-end"
      >
        {/* Username */}
        <div className="lg:col-span-3">
          <label
            htmlFor="chesscom-username"
            className="mb-1.5 flex items-center justify-between text-xs font-medium uppercase tracking-wider text-slate-400"
          >
            <span>Usuário Chess.com</span>
            <span className="font-mono-chess text-[11px] text-emerald-400/80">
              API Pública
            </span>
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              id="chesscom-username"
              type="text"
              value={username}
              onChange={(e) => onUsernameChange(e.target.value)}
              placeholder="rondann"
              className="w-full rounded-xl border border-slate-700/80 bg-[#0a0f16] py-2.5 pl-9 pr-3 text-sm font-medium text-slate-100 placeholder:text-slate-500 focus:border-emerald-500/70 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>
        </div>

        {/* Period */}
        <div className="lg:col-span-2">
          <span className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400">
            Período
          </span>
          <div className="grid grid-cols-3 gap-1 rounded-xl border border-slate-800 bg-[#0a0f16] p-1">
            {PERIOD_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => onMonthsChange(opt.value)}
                className={`rounded-lg px-2 py-1.5 text-xs font-semibold transition ${months === opt.value
                    ? "bg-emerald-500/20 text-emerald-300 shadow-inner ring-1 ring-emerald-500/40"
                    : "text-slate-400 hover:bg-slate-800/70 hover:text-slate-200"
                  }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Time Control */}
        <div className="lg:col-span-3">
          <span className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400">
            Ritmo de Jogo
          </span>
          <div className="grid grid-cols-4 gap-1 rounded-xl border border-slate-800 bg-[#0a0f16] p-1">
            {TIME_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => onTimeClassChange(opt.value)}
                className={`flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold transition ${timeClass === opt.value
                    ? "bg-cyan-500/20 text-cyan-300 ring-1 ring-cyan-500/40"
                    : "text-slate-400 hover:bg-slate-800/70 hover:text-slate-200"
                  }`}
              >
                {opt.icon}
                <span className="hidden sm:inline">{opt.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Depth & Limit */}
        <div className="grid grid-cols-2 gap-2 lg:col-span-2">
          <div>
            <label
              htmlFor="sf-depth"
              className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400"
            >
              Profundidade
            </label>
            <select
              id="sf-depth"
              value={depth}
              onChange={(e) => onDepthChange(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-700/80 bg-[#0a0f16] px-2.5 py-2.5 text-xs font-semibold text-slate-100 focus:border-emerald-500/70 focus:outline-none"
            >
              <option value={9}>Depth 9 (Rápido)</option>
              <option value={11}>Depth 11 (Padrão)</option>
              <option value={13}>Depth 13 (Profundo)</option>
              <option value={15}>Depth 15 (Torneio)</option>
            </select>
          </div>
          <div>
            <label
              htmlFor="game-limit"
              className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400"
            >
              Limite
            </label>
            <select
              id="game-limit"
              value={gameLimit}
              onChange={(e) => onGameLimitChange(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-700/80 bg-[#0a0f16] px-2.5 py-2.5 text-xs font-semibold text-slate-100 focus:border-emerald-500/70 focus:outline-none"
            >
              <option value={15}>15 jogos</option>
              <option value={30}>30 jogos</option>
              <option value={50}>50 jogos</option>
              <option value={80}>80 jogos</option>
            </select>
          </div>
        </div>

        {/* Primary Action */}
        <div className="flex gap-2 lg:col-span-2">
          <button
            type="submit"
            disabled={isFetching || !username.trim()}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Search className="h-4 w-4" />
            {isFetching ? "Buscando..." : "Importar"}
          </button>
        </div>
      </form>

      {/* Secondary Engine & Cache Action Bar */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 pt-3">
        <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-400">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0a0f16] px-2.5 py-1">
            <Database className="h-3.5 w-3.5 text-emerald-400" />
            Cache IndexedDB:{" "}
            <strong className="font-mono-chess text-slate-200">{cachedCount}</strong>{" "}
            {cachedCount === 1 ? "partida" : "partidas"}
          </span>
          {gamesCount > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0a0f16] px-2.5 py-1">
              Analisadas:{" "}
              <strong className="font-mono-chess text-cyan-300">
                {analyzedCount}/{gamesCount}
              </strong>
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onLoadDemo}
            disabled={isFetching || isAnalyzing}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/80 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-slate-600 hover:bg-slate-800 disabled:opacity-40"
            title="Carregar partidas de demonstração para testar offline"
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-400" />
            Demo Offline
          </button>

          {cachedCount > 0 && (
            <button
              type="button"
              onClick={onClearCache}
              disabled={isAnalyzing}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-1.5 text-xs font-medium text-slate-400 transition hover:border-rose-500/40 hover:text-rose-300 disabled:opacity-40"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Limpar Cache
            </button>
          )}

          {isAnalyzing ? (
            <button
              type="button"
              onClick={onStopAnalysis}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500/20 px-3.5 py-1.5 text-xs font-semibold text-rose-300 ring-1 ring-rose-500/40 transition hover:bg-rose-500/30"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              Pausar Stockfish
            </button>
          ) : (
            <button
              type="button"
              onClick={onStartAnalysis}
              disabled={gamesCount === 0 || pendingCount === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500/20 px-3.5 py-1.5 text-xs font-semibold text-cyan-200 ring-1 ring-cyan-500/40 transition hover:bg-cyan-500/30 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Cpu className="h-3.5 w-3.5" />
              {pendingCount > 0
                ? `Analisar ${pendingCount} ${pendingCount === 1 ? "partida" : "partidas"} com Stockfish`
                : gamesCount > 0
                  ? "Todas analisadas"
                  : "Analisar com Stockfish"}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
