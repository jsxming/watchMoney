// 指数行情类型
export interface IndexQuote {
  symbol: string;
  name: string;
  price: number;
  change: number;
  changePercent: number;
}

// 定义主要指数
export const MAJOR_INDICES: { symbol: string; name: string }[] = [
  { symbol: "SH000001", name: "上证指数" },
  { symbol: "SZ399001", name: "深证成指" },
  { symbol: "SZ399006", name: "创业板指" },
  { symbol: "SH000688", name: "科创50" },
  { symbol: "SH000300", name: "沪深300" },
];
