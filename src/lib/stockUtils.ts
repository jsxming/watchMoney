export function symbolToTencent(symbol: string): string {
  const upper = symbol.toUpperCase().trim();
  if (upper.startsWith("SH")) return `sh${upper.slice(2)}`;
  if (upper.startsWith("SZ")) return `sz${upper.slice(2)}`;
  if (/^[0-9]{6}$/.test(upper)) {
    const prefix = upper[0] === "6" ? "sh" : "sz";
    return `${prefix}${upper}`;
  }
  return upper;
}

export function formatPrice(price: number | null | undefined, decimals = 2): string {
  if (price == null || isNaN(price)) return "-";
  return price.toFixed(decimals);
}

export function getLevelColor(pct: number | undefined | null) {
  if (pct == null) return { bg: "#f5f5f5", text: "#333", border: "#e8e8e8" };
  const v = pct * 100;
  if (v >= 10) return { bg: "#b71c1c", text: "#fff", border: "#b71c1c" };
  if (v >= 5) return { bg: "#d63030", text: "#fff", border: "#d63030" };
  if (v >= 3) return { bg: "#eb3b3b", text: "#fff", border: "#eb3b3b" };
  if (v > 0) return { bg: "#eb3b3bbb", text: "#fff", border: "#eb3b3b" };
  if (v <= -10) return { bg: "#136b32", text: "#fff", border: "#136b32" };
  if (v <= -5) return { bg: "#1e8a45", text: "#fff", border: "#1e8a45" };
  if (v <= -3) return { bg: "#27aa5a", text: "#fff", border: "#27aa5a" };
  if (v < 0) return { bg: "#27aa5abb", text: "#fff", border: "#27aa5a" };
  return { bg: "#f5f5f5", text: "#333", border: "#e8e8e8" };
}