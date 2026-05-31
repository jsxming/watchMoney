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
}

export interface StockGroup {
  id: string;
  name: string;
  symbols: string[];
  color: string;
}
