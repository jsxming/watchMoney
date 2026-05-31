import { NextResponse } from "next/server";

// 腾讯行情API - 稳定免费接口（用于查询A股实时行情）
const TENCENT_QUOTE = "https://qt.gtimg.cn/q";

function symbolToTencentCode(symbol: string): string {
  const upper = symbol.toUpperCase();
  const code = upper.replace(/\D/g, "");
  const prefix = code.startsWith("6") || code.startsWith("9") ? "sh" : "sz";
  return `${prefix}${code}`;
}

/**
 * 解析腾讯行情返回的 CSV 格式
 * 腾讯返回: v_sh600519="1~贵州茅台~600519~...~f2~f3~f4~f5~...";
 * 字段索引: 1=Name, 2=Code, 3=CurrentPrice, 4=PreviousClose, 5=Open,
 *          6=... 32=changePercent, 33=change, 34=High, 35=Low, 36=...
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
    changePercent: parseFloat(parts[32]) || 0,
    change: parseFloat(parts[33]) || 0,
    dayHigh: parseFloat(parts[34]) || 0,
    dayLow: parseFloat(parts[35]) || 0,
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

    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0" },
      signal: AbortSignal.timeout(5000),
    });
    const text = await res.text();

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
