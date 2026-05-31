import { NextResponse } from "next/server";
import YahooFinance from "yahoo-finance2";

const yahooFinance = new YahooFinance();

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const symbol = searchParams.get("symbol");
  const range = searchParams.get("range") || "1d";

  if (!symbol) {
    return NextResponse.json({ error: "请提供股票代码" }, { status: 400 });
  }

  const rangeMap: Record<string, { period: string; interval: string }> = {
    "1d": { period: "1d", interval: "5m" },
    "5d": { period: "5d", interval: "15m" },
    "1mo": { period: "1mo", interval: "30m" },
    "3mo": { period: "3mo", interval: "1d" },
    "1y": { period: "1y", interval: "1d" },
  };

  const config = rangeMap[range] || rangeMap["1d"];

  try {
    const result = (await yahooFinance.chart(symbol, {
      period1: getPeriodStart(config.period),
      interval: config.interval as any,
    })) as any;

    const quotes = result.quotes || [];

    const priceData = quotes
      .filter((q: any) => q.close !== null)
      .map((q: any) => ({
        time: new Date((q.date as any).getTime?.() || q.date).toISOString(),
        open: q.open,
        high: q.high,
        low: q.low,
        close: q.close,
        volume: q.volume,
      }));

    // 获取当前实时报价
    const quote = await yahooFinance.quote(symbol);

    return NextResponse.json({
      symbol,
      currentPrice: (quote as any).regularMarketPrice,
      change: (quote as any).regularMarketChange,
      changePercent: (quote as any).regularMarketChangePercent,
      name: (quote as any).shortName || (quote as any).longName || symbol,
      priceData,
    });
  } catch (error) {
    console.error("Stock history error:", error);
    return NextResponse.json(
      { error: "获取历史数据失败，请稍后重试" },
      { status: 500 }
    );
  }
}

function getPeriodStart(period: string): Date {
  const now = new Date();
  const map: Record<string, number> = {
    "1d": 1,
    "5d": 5,
    "1mo": 30,
    "3mo": 90,
    "1y": 365,
  };
  const days = map[period] || 1;
  return new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
}
