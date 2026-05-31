import { NextResponse } from "next/server";
import YahooFinance from "yahoo-finance2";

const yahooFinance = new YahooFinance();

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q");

  if (!query || query.trim().length < 1) {
    return NextResponse.json({ results: [] });
  }

  try {
    const result = (await yahooFinance.search(query, {
      quotesCount: 10,
      newsCount: 0,
      enableFuzzyQuery: true,
    })) as any;

    const stocks = (result.quotes || [])
      .filter((q: any) => q.symbol && q.symbol.includes(".") === false)
      .filter((q: any) => q.isYahooFinance)
      .map((q: any) => ({
        symbol: q.symbol,
        name: q.shortname || q.longname || q.symbol,
        exchange: q.exchange,
        type: q.quoteType,
        score: q.score,
      }));

    return NextResponse.json({ results: stocks.slice(0, 10) });
  } catch (error) {
    console.error("Stock search error:", error);
    return NextResponse.json(
      { error: "搜索失败，请稍后重试" },
      { status: 500 }
    );
  }
}
