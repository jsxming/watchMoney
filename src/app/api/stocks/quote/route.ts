import { NextResponse } from "next/server";
import { fetchTencentAsGBK } from "@/lib/tencent";

// 腾讯行情API - 稳定免费接口（用于查询A股实时行情）
const TENCENT_QUOTE = "https://qt.gtimg.cn/q";

function symbolToTencentCode(symbol: string): string {
  const upper = symbol.toUpperCase();
  const code = upper.replace(/\D/g, "");
  const prefix = code.startsWith("6") || code.startsWith("9") ? "sh" : "sz";
  return `${prefix}${code}`;
}

/** 腾讯行情CSV字段:
 *  [1]=名称 [2]=代码 [3]=现价 [4]=昨收 [5]=今开
 *  [6]=成交量(手) ... [32]=涨跌额 [33]=涨跌幅(%) [34]=最高 [35]=最低
 */
function parseTencentQuote(raw: string): Record<string, any> | null {
  if (!raw || !raw.includes("~")) return null;
  const parts = raw.split("~");
  return {
    name: parts[1] || "",
    code: parts[2] || "",
    price: parseFloat(parts[3]) || 0,
    previousClose: parseFloat(parts[4]) || 0,
    open: parseFloat(parts[5]) || 0,
    volume: parseInt(parts[6]?.replace(/,/g, "") || "0", 10) || 0,
    change: parseFloat(parts[31]) || 0,
    changePercent: parseFloat(parts[32]) || 0,
    dayHigh: parseFloat(parts[33]) || 0,
    dayLow: parseFloat(parts[34]) || 0,
  };
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const symbolsParam = searchParams.get("symbols");

  if (!symbolsParam) {
    return NextResponse.json({ error: "请提供股票代码" }, { status: 400 });
  }

  const symbols = symbolsParam.split(",").map((s) => s.trim()).filter(Boolean);

  try {
    const codes = symbols.map(symbolToTencentCode).join(",");
    const url = `${TENCENT_QUOTE}=${codes}`;

    const text = await fetchTencentAsGBK(url);

    // 腾讯返回的是多行 `v_sh600519="...";\nv_sz000001="...";` 格式
    const lines = text.split("\n").filter(Boolean);
    const results = [];

    for (const line of lines) {
      const match = line.match(/v_[a-z0-9]+="(.+?)";?$/);
      if (!match) continue;
      const parsed = parseTencentQuote(match[1]);
      if (parsed && parsed.code) {
        results.push({
          symbol: parsed.code,
          name: parsed.name || parsed.code,
          price: parsed.price,
          change: parsed.change,
          changePercent: parsed.changePercent != null ? parsed.changePercent / 100 : null,
          dayHigh: parsed.dayHigh,
          dayLow: parsed.dayLow,
          volume: parsed.volume,
          previousClose: parsed.previousClose,
          open: parsed.open,
        });
      }
    }

    return NextResponse.json({ results });
  } catch (error) {
    console.error("Stock quote error:", error);
    return NextResponse.json(
      { error: "获取行情失败，请稍后重试" },
      { status: 500 }
    );
  }
}
