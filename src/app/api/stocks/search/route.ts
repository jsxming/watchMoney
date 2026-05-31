import { NextResponse } from "next/server";

// 东方财富搜索API - 免费公开接口
const SEARCH_URL = "https://searchadapter.eastmoney.com/api/suggest/get";

const MARKET_MAP: Record<number, string> = {
  1: "SH",
  0: "SZ",
};

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q");

  if (!query || query.trim().length < 1) {
    return NextResponse.json({ results: [] });
  }

  try {
    const url = `${SEARCH_URL}?input=${encodeURIComponent(query.trim())}&type=14&token=D43BF722C8E33BDC906FB84D85E326E8&count=10`;
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0" },
    });
    const data = await res.json();

    const items: Array<{
      Code: string;
      InnerName?: string;
      Name?: string;
      MarketType: number;
    }> = data?.QuotationCodeTable?.Data || [];

    const stocks = items
      .filter((item) => item.Code)
      .map((item) => ({
        symbol: item.Code,
        name: item.InnerName || item.Name || item.Code,
        exchange: MARKET_MAP[item.MarketType] || "",
        marketType: item.MarketType,
        secId: `${item.MarketType}.${item.Code}`,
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
