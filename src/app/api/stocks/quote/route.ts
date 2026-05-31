import { NextResponse } from "next/server";

// 东方财富实时行情API - 免费公开接口
const QUOTE_URL = "https://push2.eastmoney.com/api/qt/ulist.np/get";

const MARKET_MAP: Record<string, number> = {
  SH: 1,
  SZ: 0,
};

function symbolToSecId(symbol: string): string {
  const upper = symbol.toUpperCase();
  let marketType: number;
  if (upper.startsWith("SH")) {
    marketType = 1;
    return `${marketType}.${upper.slice(2)}`;
  } else if (upper.startsWith("SZ")) {
    marketType = 0;
    return `${marketType}.${upper.slice(2)}`;
  }
  // Auto-detect: SH for 6xx, 9xx; SZ for 0xx, 3xx, 2xx
  const code = upper.replace(/\D/g, "");
  if (code.startsWith("6") || code.startsWith("9")) {
    marketType = 1;
  } else {
    marketType = 0;
  }
  return `${marketType}.${code}`;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const symbolsParam = searchParams.get("symbols");

  if (!symbolsParam) {
    return NextResponse.json({ error: "请提供股票代码" }, { status: 400 });
  }

  const symbols = symbolsParam.split(",").map((s) => s.trim()).filter(Boolean);

  try {
    const secids = symbols.map(symbolToSecId).join(",");
    const url = `${QUOTE_URL}?fltt=2&fields=f2,f3,f4,f5,f6,f12,f14,f15,f16,f17,f18&secids=${secids}`;

    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0" },
    });
    const data = await res.json();
    const items = data?.data?.diff || [];

    const results = items.map((item: any) => ({
      symbol: item.f12,
      name: item.f14 || item.f12,
      price: item.f2,
      change: item.f4,
      changePercent: item.f3 != null ? item.f3 / 100 : null,
      dayHigh: item.f15,
      dayLow: item.f16,
      volume: item.f5,
      previousClose: item.f18,
      open: item.f17,
    }));

    return NextResponse.json({ results });
  } catch (error) {
    console.error("Stock quote error:", error);
    return NextResponse.json(
      { error: "获取行情失败，请稍后重试" },
      { status: 500 }
    );
  }
}
