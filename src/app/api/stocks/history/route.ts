import { NextResponse } from "next/server";
import { fetchTencentAsGBK } from "@/lib/tencent";

// 腾讯行情API（实时报价）
const TENCENT_QUOTE = "https://qt.gtimg.cn/q";

// 腾讯K线API
const TENCENT_KLINE = "https://web.ifzq.gtimg.cn/appstock/app/fqkline/get";

function symbolToTencent(symbol: string): string {
  const upper = symbol.toUpperCase();
  const code = upper.replace(/\D/g, "");
  const prefix = code.startsWith("6") || code.startsWith("9") ? "sh" : "sz";
  return `${prefix}${code}`;
}

const RANGE_MAP: Record<string, { tencent: string; limit: number; label: string }> = {
  "intraday": { tencent: "5m",  limit: 289, label: "分时" },
  "daily":    { tencent: "day", limit: 365, label: "日K" },
  "weekly":   { tencent: "week", limit: 156, label: "周K" },
  "monthly":  { tencent: "month", limit: 60,  label: "月K" },
};

/** 腾讯行情CSV字段:
 *  [1]=名称 [3]=现价 [4]=昨收 [5]=今开
 *  [32]=涨跌额 [33]=涨跌幅(%) [34]=最高 [35]=最低
 */
function parseTencentQuote(raw: string): Record<string, any> | null {
  if (!raw || !raw.includes("~")) return null;
  const parts = raw.split("~");
  return {
    name: parts[1] || "",
    price: parseFloat(parts[3]) || 0,
    change: parseFloat(parts[31]) || 0,
    changePercent: parseFloat(parts[32]) || 0,
    dayHigh: parseFloat(parts[33]) || 0,
    dayLow: parseFloat(parts[34]) || 0,
  };
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const symbol = searchParams.get("symbol");
  const range = searchParams.get("range") || "daily";

  if (!symbol) {
    return NextResponse.json({ error: "请提供股票代码" }, { status: 400 });
  }

  const config = RANGE_MAP[range] || RANGE_MAP["daily"];
  const tsCode = symbolToTencent(symbol);

  try {
    // ---- 获取K线数据 ----
    const tencentUrl = `${TENCENT_KLINE}?param=${tsCode},${config.tencent},,,${config.limit},qfq`;
    const res = await fetch(tencentUrl, {
      headers: { "User-Agent": "Mozilla/5.0" },
      signal: AbortSignal.timeout(8000),
    });
    const data = await res.json();

    // 解析腾讯K线返回格式
    let klineRaw: string[][] = [];
    const klineKey = `qfq${config.tencent === "day" ? "day" : config.tencent}`;
    if (data?.data?.[tsCode]?.[klineKey]) {
      klineRaw = data.data[tsCode][klineKey];
    } else if (data?.data?.[tsCode]?.[config.tencent]) {
      klineRaw = data.data[tsCode][config.tencent];
    }

    // 腾讯K线格式: [日期, 开盘, 收盘, 最高, 最低, 成交量]
    const priceData = klineRaw
      .filter((k) => k && Array.isArray(k) && k.length >= 5)
      .map((k) => ({
        time: k[0],
        open: parseFloat(k[1]),
        close: parseFloat(k[2]),
        high: parseFloat(k[3]),
        low: parseFloat(k[4]),
        volume: parseFloat(k[5]) || 0,
      }));

    const firstClose = priceData.length > 0 ? priceData[0].close : 0;
    const lastClose = priceData.length > 0 ? priceData[priceData.length - 1].close : 0;

    // ---- 获取实时行情（使用腾讯API获取名称和最新价） ----
    let currentPrice = lastClose;
    let change = 0;
    let changePercent = 0;
    let name = symbol;

    const currentQuoteUrl = `${TENCENT_QUOTE}=${tsCode}`;
    try {
      const text = await fetchTencentAsGBK(currentQuoteUrl);
      // 逐行匹配（与quote路由一致），避免$锚定末尾换行问题
      const qLines = text.split("\n").filter(Boolean);
      for (const qLine of qLines) {
        const m = qLine.match(/v_[a-z0-9]+="(.+?)";?$/);
        if (!m) continue;
        const q = parseTencentQuote(m[1]);
        if (q && q.price > 0) {
          currentPrice = q.price;
          change = q.change || (currentPrice - firstClose);
          changePercent = q.changePercent != null
            ? q.changePercent / 100
            : (firstClose > 0 ? (currentPrice - firstClose) / firstClose : 0);
          name = q.name || symbol;
          break;
        }
      }
    } catch {
      // fallback: 用K线数据估算
      if (priceData.length > 1) {
        change = lastClose - priceData[0].open;
        changePercent = priceData[0].open > 0 ? change / priceData[0].open : 0;
      }
    }

    // ---- 计算技术指标 ----
    const calcMA = (arr: number[], period: number): (number | null)[] => {
      const result: (number | null)[] = [];
      for (let i = 0; i < arr.length; i++) {
        if (i < period - 1) {
          result.push(null);
        } else {
          let sum = 0;
          for (let j = i - period + 1; j <= i; j++) sum += arr[j];
          result.push(Math.round((sum / period) * 100) / 100);
        }
      }
      return result;
    };

    const closes = priceData.map((p) => p.close);
    const volumes = priceData.map((p) => p.volume);

    const ma5 = calcMA(closes, 5);
    const ma10 = calcMA(closes, 10);
    const ma20 = calcMA(closes, 20);
    const ma60 = calcMA(closes, 60);

    const allHighs = priceData.map((p) => p.high);
    const allLows = priceData.map((p) => p.low);
    const maxHigh = allHighs.length > 0 ? Math.max(...allHighs) : 0;
    const minLow = allLows.length > 0 ? Math.min(...allLows) : 0;
    const totalVol = volumes.reduce((a, b) => a + b, 0);
    const firstOpen = priceData.length > 0 ? priceData[0].open : 0;

    const amp = firstClose > 0 ? ((maxHigh - minLow) / firstClose) * 100 : 0;

    const avgVol = volumes.length > 0
      ? volumes.reduce((a, b) => a + b, 0) / volumes.length
      : 1;
    const turnoverRate = Math.min(
      Math.round(((volumes[volumes.length - 1] || 0) / avgVol) * 2 * 100) / 100,
      100
    );

    return NextResponse.json({
      symbol,
      currentPrice,
      change,
      changePercent: Math.round(changePercent * 100000) / 100000,
      name,
      priceData,
      previousClose: firstClose,
      high: maxHigh,
      low: minLow,
      open: firstOpen,
      totalVolume: totalVol,
      amplitude: Math.round(amp * 100) / 100,
      turnoverRate,
      maData: { ma5, ma10, ma20, ma60 },
    });
  } catch (error) {
    console.error("Stock history error:", error);
    return NextResponse.json(
      { error: "获取历史数据失败，请稍后重试" },
      { status: 500 }
    );
  }
}
