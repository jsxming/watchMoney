import { NextResponse } from "next/server";
import YahooFinance from "yahoo-finance2";

const yahooFinance = new YahooFinance();

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const symbolsParam = searchParams.get("symbols");

  if (!symbolsParam) {
    return NextResponse.json({ error: "请提供股票代码" }, { status: 400 });
  }

  const symbols = symbolsParam.split(",").map((s) => s.trim()).filter(Boolean);

  try {
    const quotes = (await yahooFinance.quote(symbols)) as any;

    const results = (Array.isArray(quotes) ? quotes : [quotes]).map(
      (q: any) => ({
        symbol: q.symbol,
        name: q.shortName || q.longName || q.symbol,
        price: q.regularMarketPrice,
        change: q.regularMarketChange,
        changePercent: q.regularMarketChangePercent,
        currency: q.currency,
        marketState: q.marketState,
        dayHigh: q.regularMarketDayHigh,
        dayLow: q.regularMarketDayLow,
        volume: q.regularMarketVolume,
        marketCap: q.marketCap,
        previousClose: q.regularMarketPreviousClose,
        open: q.regularMarketOpen,
      })
    );

    return NextResponse.json({ results });
  } catch (error) {
    console.error("Stock quote error:", error);
    return NextResponse.json(
      { error: "获取行情失败，请稍后重试" },
      { status: 500 }
    );
  }
}
