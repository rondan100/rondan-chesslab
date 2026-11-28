import { NextRequest, NextResponse } from "next/server";
import { fetchChessComGames } from "@/lib/chesscom";
import type { PeriodMonths, TimeClassFilter } from "@/types/chess";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const username = (searchParams.get("username") || "rondann").trim();
  const monthsRaw = Number.parseInt(searchParams.get("months") || "3", 10);
  const timeClassRaw = (searchParams.get("timeClass") || "all").toLowerCase();
  const maxGamesRaw = Number.parseInt(searchParams.get("limit") || "50", 10);

  if (!username || !/^[a-zA-Z0-9_-]{2,40}$/.test(username)) {
    return NextResponse.json(
      { error: "Nome de usuário inválido. Informe um usuário válido do Chess.com." },
      { status: 400 }
    );
  }

  const months: PeriodMonths =
    monthsRaw === 1 || monthsRaw === 3 || monthsRaw === 6 ? monthsRaw : 3;

  const timeClass: TimeClassFilter =
    timeClassRaw === "rapid" ||
      timeClassRaw === "blitz" ||
      timeClassRaw === "bullet" ||
      timeClassRaw === "all"
      ? timeClassRaw
      : "all";

  const maxGames = Number.isNaN(maxGamesRaw) ? 50 : Math.min(Math.max(maxGamesRaw, 5), 150);

  try {
    const data = await fetchChessComGames({
      username,
      months,
      timeClass,
      maxGames,
    });

    return NextResponse.json(data, {
      headers: {
        "Cache-Control": "public, s-maxage=120, stale-while-revalidate=300",
      },
    });
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Erro ao consultar a API pública do Chess.com.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
