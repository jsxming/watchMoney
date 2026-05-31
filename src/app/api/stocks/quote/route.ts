import { NextResponse } from "next/server";
import { fetchTencentAsGBK } from "@/lib/tencent";

const TENCENT_QUOTE = "https://qt.gtimg.cn/q";

function symbolToTencentCode(symbol: string): string {
  const upper = symbol.toUpperCase();
  const code = upper.replace(/\D/g, "");
  const prefix = code.startsWith("6") || code.startsWith("9") ? "sh" : "sz";
  return `${prefix}${code}`;
}

/**
 * @param raw 腾讯CSV
 * [1]=名称 [3]=现价 [4]=昨收 [5]=今开
 * [31]=涨跌额 [32]=涨跌幅(%) [33]=最高 [34]=最低
 */
function parseTencentQuote(raw: string): Record<string, any> | null {
  if (!raw || !raw.includes("~")) return null;
  const p = raw.split("~");
  return {
    name: p[1] || "",
    code: p[2] || "",
    price: parseFloat(p[3]) || 0,
    previousClose: parseFloat(p[4]) || 0,
    open: parseFloat(p[5]) || 0,
    volume: parseInt(p[6]?.replace(/,/g, "") || "0", 10) || 0,
    changeAmount: parseFloat(p[31]) || 0,
    changePercent: parseFloat(p[32]) || 0,
    dayHigh: parseFloat(p[33]) || 0,
    dayLow: parseFloat(p[34]) || 0,
  };
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const symbolsParam = searchParams.get("symbols");
  if (!symbolsParam) return NextResponse.json({ error: "请提供股票代码" }, { status: 400 });

  const symbols = symbolsParam.split(",").map((s) => s.trim()).filter(Boolean);

  try {
    const codes = symbols.map(symbolToTencentCode).join(",");
    const text = await fetchTencentAsGBK(`${TENCENT_QUOTE}=${codes}`);
    const lines = text.split("\n").filter(Boolean);
    const results = [];

    for (const line of lines) {
      const match = line.match(/v_[a-z0-9]+="(.+?)";?$/);
      if (!match) continue;
      const q = parseTencentQuote(match[1]);
      if (q && q.code) {
        results.push({
          symbol: q.code,
          name: q.name || q.code,
          price: q.price,
          change: q.changeAmount,
          changePercent: Math.round(q.changePercent * 10000) / 10000 / 100,
          dayHigh: q.dayHigh,
          dayLow: q.dayLow,
          volume: q.volume,
          previousClose: q.previousClose,
          open: q.open,
        });
      }
    }
    return NextResponse.json({ results });
  } catch (error) {
    console.error("Stock quote error:", error);
    return NextResponse.json({ error: "获取行情失败" }, { status: 500 });
  }
}
