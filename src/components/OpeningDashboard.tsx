"use client";

import React, { useMemo, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { ArrowUpDown, Crosshair, BarChart3, Table2 } from "lucide-react";
import type { OpeningAggregate, PlayerColor } from "@/types/chess";

interface OpeningDashboardProps {
  openings: OpeningAggregate[];
  onTrainOpening: (openingFamily: string, eco: string) => void;
}

type SortKey =
  | "gamesCount"
  | "winRate"
  | "acpl"
  | "opening15Acpl"
  | "blundersPer100"
  | "mistakesPer100";

export function OpeningDashboard({
  openings,
  onTrainOpening,
}: OpeningDashboardProps) {
  const [colorFilter, setColorFilter] = useState<"all" | PlayerColor>("all");
  const [sortBy, setSortBy] = useState<SortKey>("gamesCount");
  const [sortAsc, setSortAsc] = useState(false);

  const filtered = useMemo(() => {
    const base =
      colorFilter === "all"
        ? openings
        : openings.filter((o) => o.color === colorFilter);

    return [...base].sort((a, b) => {
      const diff = a[sortBy] - b[sortBy];
      return sortAsc ? diff : -diff;
    });
  }, [openings, colorFilter, sortBy, sortAsc]);

  const whiteCount = useMemo(
    () => openings.filter((o) => o.color === "white").reduce((s, o) => s + o.gamesCount, 0),
    [openings]
  );
  const blackCount = useMemo(
    () => openings.filter((o) => o.color === "black").reduce((s, o) => s + o.gamesCount, 0),
    [openings]
  );

  const chartData = useMemo(() => {
    return filtered.slice(0, 8).map((o) => ({
      label: `${o.eco} (${o.color === "white" ? "B" : "P"})`,
      fullName: `${o.eco} — ${o.openingName}`,
      acpl: o.acpl,
      opening15Acpl: o.opening15Acpl,
      inaccuracies: o.inaccuraciesPer100,
      mistakes: o.mistakesPer100,
      blunders: o.blundersPer100,
      winRate: o.winRate,
      drawRate: o.drawRate,
      lossRate: o.lossRate,
      games: o.gamesCount,
    }));
  }, [filtered]);

  const handleSort = (key: SortKey) => {
    if (sortBy === key) {
      setSortAsc(!sortAsc);
    } else {
      setSortBy(key);
      setSortAsc(false);
    }
  };

  if (openings.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-[#101620] p-10 text-center text-sm text-slate-400">
        Importe partidas do Chess.com para visualizar o dashboard estatístico por código ECO.
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Color Filter Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-100">
            <BarChart3 className="h-5 w-5 text-emerald-400" />
            Desempenho Estatístico por Abertura (ECO)
          </h2>
          <p className="text-xs text-slate-400">
            Separação por cor, taxa de resultado, ACPL geral vs. primeiros 15 lances e erros a cada
            100 lances
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-800 bg-[#0b1017] p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setColorFilter("all")}
            className={`rounded-lg px-3 py-1.5 transition ${
              colorFilter === "all"
                ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Todas ({whiteCount + blackCount})
          </button>
          <button
            type="button"
            onClick={() => setColorFilter("white")}
            className={`rounded-lg px-3 py-1.5 transition ${
              colorFilter === "white"
                ? "bg-slate-100 text-slate-950"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Brancas ({whiteCount})
          </button>
          <button
            type="button"
            onClick={() => setColorFilter("black")}
            className={`rounded-lg px-3 py-1.5 transition ${
              colorFilter === "black"
                ? "bg-slate-700 text-white ring-1 ring-slate-500"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Pretas ({blackCount})
          </button>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {/* Chart 1: ACPL Geral vs Primeiros 15 Lances */}
        <div className="rounded-2xl border border-slate-800/80 bg-[#101620] p-4">
          <h3 className="mb-1 text-sm font-semibold text-slate-200">
            ACPL por Abertura (Geral vs. Primeiros 15 Lances)
          </h3>
          <p className="mb-4 text-xs text-slate-400">
            Quanto menor o ACPL, maior a precisão técnica na abertura
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis
                  dataKey="label"
                  tick={{ fill: "#94a3b8", fontSize: 11 }}
                  axisLine={{ stroke: "#334155" }}
                />
                <YAxis
                  tick={{ fill: "#94a3b8", fontSize: 11 }}
                  axisLine={{ stroke: "#334155" }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0c121b",
                    border: "1px solid #334155",
                    borderRadius: "10px",
                    fontSize: "12px",
                  }}
                  labelFormatter={(_, payload) =>
                    payload?.[0]?.payload?.fullName || ""
                  }
                />
                <Legend wrapperStyle={{ fontSize: "11px" }} />
                <Bar
                  dataKey="acpl"
                  name="ACPL Geral (cp)"
                  fill="#06b6d4"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="opening15Acpl"
                  name="ACPL ≤15 Lances (cp)"
                  fill="#f43f5e"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 2: Win / Draw / Loss + Errors per 100 moves */}
        <div className="rounded-2xl border border-slate-800/80 bg-[#101620] p-4">
          <h3 className="mb-1 text-sm font-semibold text-slate-200">
            Taxa de Erros a cada 100 Lances (Inacc / Mist / Blund)
          </h3>
          <p className="mb-4 text-xs text-slate-400">
            Distribuição de imprecisões, erros médios e blunders por código ECO
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis
                  dataKey="label"
                  tick={{ fill: "#94a3b8", fontSize: 11 }}
                  axisLine={{ stroke: "#334155" }}
                />
                <YAxis
                  tick={{ fill: "#94a3b8", fontSize: 11 }}
                  axisLine={{ stroke: "#334155" }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0c121b",
                    border: "1px solid #334155",
                    borderRadius: "10px",
                    fontSize: "12px",
                  }}
                  labelFormatter={(_, payload) =>
                    payload?.[0]?.payload?.fullName || ""
                  }
                />
                <Legend wrapperStyle={{ fontSize: "11px" }} />
                <Bar
                  dataKey="inaccuracies"
                  name="Inaccuracies / 100"
                  stackId="err"
                  fill="#f59e0b"
                />
                <Bar
                  dataKey="mistakes"
                  name="Mistakes / 100"
                  stackId="err"
                  fill="#f97316"
                />
                <Bar
                  dataKey="blunders"
                  name="Blunders / 100"
                  stackId="err"
                  fill="#f43f5e"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Interactive Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-800/80 bg-[#101620]">
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
          <span className="flex items-center gap-2 text-sm font-semibold text-slate-200">
            <Table2 className="h-4 w-4 text-cyan-400" />
            Tabela Interativa por ECO ({filtered.length} linhas)
          </span>
          <span className="text-xs text-slate-400">
            Clique nos cabeçalhos para ordenar
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] text-left text-xs">
            <thead className="border-b border-slate-800 bg-[#0b1018] text-[11px] uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-4 py-3">ECO / Abertura</th>
                <th className="px-3 py-3">Cor</th>
                <th className="px-3 py-3">
                  <button
                    type="button"
                    onClick={() => handleSort("gamesCount")}
                    className="inline-flex items-center gap-1 hover:text-slate-100"
                  >
                    Partidas <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3">
                  <button
                    type="button"
                    onClick={() => handleSort("winRate")}
                    className="inline-flex items-center gap-1 hover:text-slate-100"
                  >
                    Vitória / Empate / Derrota <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort("acpl")}
                    className="inline-flex items-center gap-1 hover:text-slate-100"
                  >
                    ACPL <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort("opening15Acpl")}
                    className="inline-flex items-center gap-1 hover:text-slate-100"
                  >
                    ACPL ≤15 <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort("mistakesPer100")}
                    className="inline-flex items-center gap-1 hover:text-slate-100"
                  >
                    Inacc / Mist / Blund (/100) <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3 text-right">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filtered.map((o) => {
                const isAnalyzed = o.analyzedGamesCount > 0;
                return (
                  <tr
                    key={o.key}
                    className="transition hover:bg-slate-800/35"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-chess rounded bg-slate-800 px-1.5 py-0.5 text-[11px] font-bold text-cyan-300">
                          {o.eco}
                        </span>
                        <div>
                          <div className="font-semibold text-slate-100">
                            {o.openingName}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {o.openingFamily}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`inline-block rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                          o.color === "white"
                            ? "bg-slate-100 text-slate-900"
                            : "bg-slate-800 text-slate-200 ring-1 ring-slate-600"
                        }`}
                      >
                        {o.color === "white" ? "Brancas" : "Pretas"}
                      </span>
                    </td>
                    <td className="px-3 py-3 font-mono-chess">
                      <span className="font-semibold text-slate-100">{o.gamesCount}</span>
                      <span className="ml-1 text-[10px] text-slate-500">
                        ({o.analyzedGamesCount} anal.)
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <div className="w-40">
                        <div className="mb-1 flex justify-between font-mono-chess text-[10px]">
                          <span className="text-emerald-400">{o.winRate}%</span>
                          <span className="text-slate-400">{o.drawRate}%</span>
                          <span className="text-rose-400">{o.lossRate}%</span>
                        </div>
                        <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-800">
                          <div
                            className="bg-emerald-500"
                            style={{ width: `${o.winRate}%` }}
                          />
                          <div
                            className="bg-slate-400"
                            style={{ width: `${o.drawRate}%` }}
                          />
                          <div
                            className="bg-rose-500"
                            style={{ width: `${o.lossRate}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-right font-mono-chess font-semibold">
                      {isAnalyzed ? (
                        <span
                          className={
                            o.acpl >= 70
                              ? "text-rose-400"
                              : o.acpl >= 45
                              ? "text-amber-300"
                              : "text-emerald-300"
                          }
                        >
                          {o.acpl}
                        </span>
                      ) : (
                        <span className="text-slate-600">—</span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right font-mono-chess font-semibold">
                      {isAnalyzed ? (
                        <span
                          className={
                            o.opening15Acpl >= 70
                              ? "text-rose-400"
                              : o.opening15Acpl >= 45
                              ? "text-amber-300"
                              : "text-cyan-300"
                          }
                        >
                          {o.opening15Acpl}
                        </span>
                      ) : (
                        <span className="text-slate-600">—</span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right font-mono-chess">
                      {isAnalyzed ? (
                        <div className="inline-flex items-center gap-1.5">
                          <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-amber-300">
                            {o.inaccuraciesPer100}
                          </span>
                          <span className="rounded bg-orange-500/15 px-1.5 py-0.5 text-orange-300">
                            {o.mistakesPer100}
                          </span>
                          <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-rose-300">
                            {o.blundersPer100}
                          </span>
                        </div>
                      ) : (
                        <span className="text-slate-600">Pendente</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onTrainOpening(o.openingFamily, o.eco)}
                        disabled={o.puzzlesCount === 0}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 transition hover:bg-emerald-500/20 disabled:cursor-not-allowed disabled:border-slate-800 disabled:bg-slate-900 disabled:text-slate-600"
                      >
                        <Crosshair className="h-3 w-3" />
                        {o.puzzlesCount > 0 ? `Treinar (${o.puzzlesCount})` : "0 erros"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
