import { NextResponse } from "next/server";

// 东方财富K线API - 免费公开接口
const KLINE_URL = "https://push2his.eastmoney.com/api/qt/stock/kline/get";

// 东方财富实时行情API
const QUOTE_URL = "https://push2.eastmoney.com/api/qt/stock/get";

function symbolToSecId(symbol: string): string {
  const upper = symbol.toUpperCase();
  if (upper.startsWith("SH")) return `1.${upper.slice(2)}`;
  if (upper.startsWith("SZ")) return `0.${upper.slice(2)}`;
  const code = upper.replace(/\D/g, "");
  return code.startsWith("6") || code.startsWith("9") ? `1.${code}` : `0.${code}`;
}

const RANGE_MAP: Record<string, { klt: number; fqt: number; days: number; limit: number }> = {
  "1d":  { klt: 5,  fqt: 1, days: 1,  limit: 289 },  // 5分钟线
  "5d":  { klt: 15, fqt: 1, days: 5,  limit: 289 },  // 15分钟线
  "1mo": { klt: 30, fqt: 1, days: 30, limit: 480 },  // 30分钟线
  "3mo": { klt: 101, fqt: 1, days: 90, limit: 180 }, // 日K
  "1y":  { klt: 101, fqt: 1, days: 365, limit: 365 },// 日K
};

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const symbol = searchParams.get("symbol");
  const range = searchParams.get("range") || "1d";

  if (!symbol) {
    return NextResponse.json({ error: "请提供股票代码" }, { status: 400 });
  }

  const config = RANGE_MAP[range] || RANGE_MAP["1d"];
  const secid = symbolToSecId(symbol);
  const end = Math.floor(Date.now() / 1000);
  const begin = end - config.days * 24 * 60 * 60;

  try {
    // 获取K线数据
    const klineUrl = `${KLINE_URL}?secid=${secid}&ut=fa5fd1943c7b386f172d6893dbbd3c0a&fields1=f1,f2,f3,f4,f5,f6&fields2=f51,f52,f53,f54,f55,f56,f57,f58,f59,f60,f61&klt=${config.klt}&fqt=${config.fqt}&beg=${begin}&end=${end}&lmt=${config.limit}`;

    const res = await fetch(klineUrl, {
      headers: { "User-Agent": "Mozilla/5.0" },
    });
    const data = await res.json();
    const klineData = data?.data?.klines || [];

    const priceData = klineData
      .filter((k: string) => k)
      .map((k: string) => {
        const parts = k.split(",");
        return {
          time: parts[0],
          open: parseFloat(parts[1]),
          close: parseFloat(parts[2]),
          high: parseFloat(parts[3]),
          low: parseFloat(parts[4]),
          volume: parseFloat(parts[5]),
        };
      });

    // 获取当前实时报价
    const quoteUrl = `${QUOTE_URL}?secid=${secid}&ut=fa5fd1943c7b386f172d6893dbbd3c0a&fields=f2,f3,f4,f12,f14,f15,f16,f17,f18`;
    const quoteRes = await fetch(quoteUrl, {
      headers: { "User-Agent": "Mozilla/5.0" },
    });
    const quoteData = await quoteRes.json();
    const q = quoteData?.data || {};

    return NextResponse.json({
      symbol,
      currentPrice: q.f2,
      change: q.f4,
      changePercent: q.f3 != null ? q.f3 / 100 : null,
      name: q.f14 || symbol,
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
