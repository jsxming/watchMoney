export interface StockInfo {
  symbol: string;
  name: string;
  exchange?: string;
  type?: string;
}

export interface StockQuote {
  symbol: string;
  name: string;
  price: number;
  change: number;
  changePercent: number;
  currency: string;
  marketState: string;
  dayHigh: number;
  dayLow: number;
  volume: number;
  marketCap?: number;
  previousClose: number;
  open: number;
}

export interface PricePoint {
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface StockHistory {
  symbol: string;
  currentPrice: number;
  change: number;
  changePercent: number;
  name: string;
  priceData: PricePoint[];
  previousClose?: number;
  /** 最高价 */
  high?: number;
  /** 最低价 */
  low?: number;
  /** 开盘价 */
  open?: number;
  /** 总成交量 */
  totalVolume?: number;
  /** 成交额 */
  turnover?: number;
  /** 换手率 */
  turnoverRate?: number;
  /** 振幅 */
  amplitude?: number;
  /** MA5/MA10/MA20/MA60 均线数据 */
  maData?: {
    ma5?: (number | null)[];
    ma10?: (number | null)[];
    ma20?: (number | null)[];
    ma60?: (number | null)[];
  };
}

export interface StockGroup {
  id: string;
  name: string;
  symbols: string[];
  color: string;
}
