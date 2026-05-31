import { NextResponse } from "next/server";
import { fetchTencentAsGBK } from "@/lib/tencent";

/** 腾讯行情API */
const TENCENT_QUOTE = "https://qt.gtimg.cn/q";

/** 主要指数对应腾讯代码 */
const INDEX_CODES: Record<string, { q: string; name: string }> = {
  SH000001: { q: "sh000001", name: "上证指数" },
  SZ399001: { q: "sz399001", name: "深证成指" },
  SZ399006: { q: "sz399006", name: "创业板指" },
  SH000688: { q: "sh000688", name: "科创50" },
  SH000300: { q: "sh000300", name: "沪深300" },
};

/** 字段索引: [1]=名称 [3]=现价 [32]=涨跌额 [33]=涨跌幅% */
function parse(raw: string): Record<string, any> | null {
  if (!raw || !raw.includes("~")) return null;
  const p = raw.split("~");
  return {
    name: p[1] || "",
    code: p[2] || "",
    price: parseFloat(p[3]) || 0,
    change: parseFloat(p[32]) || 0,
    changePercent: parseFloat(p[33]) || 0,
  };
}

export async function GET() {
  try {
    const codes = Object.values(INDEX_CODES)
      .map((i) => i.q)
      .join(",");

    const text = await fetchTencentAsGBK(`${TENCENT_QUOTE}=${codes}`);
    const lines = text.split("\n").filter(Boolean);
    const results = [];

    for (const line of lines) {
      const m = line.match(/v_[a-z0-9]+="(.+?)";?$/);
      if (!m) continue;
      const q = parse(m[1]);
      if (!q || !q.code) continue;
      const info = Object.values(INDEX_CODES).find((i) =>
        i.q.endsWith(q.code)
      );
      results.push({
        symbol: q.code,
        name: info?.name || q.name,
        price: q.price,
        change: q.change,
        changePercent: q.changePercent / 100,
      });
    }

    return NextResponse.json({ results });
  } catch (error) {
    console.error("Index quote error:", error);
    return NextResponse.json({ error: "获取指数失败" }, { status: 500 });
  }
}
