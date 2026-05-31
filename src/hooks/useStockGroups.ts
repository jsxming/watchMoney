"use client";

import { useState, useCallback, useEffect } from "react";
import type { StockGroup } from "@/types/stock";

const STORAGE_KEY = "stock-groups";
const DEFAULT_GROUPS: StockGroup[] = [
  { id: "all", name: "全部", symbols: [], color: "#1677ff" },
  { id: "watchlist", name: "自选", symbols: ["600519", "000001", "300750"], color: "#52c41a" },
];

const COLORS = [
  "#1677ff", "#52c41a", "#faad14", "#ff4d4f",
  "#722ed1", "#13c2c2", "#eb2f96", "#fa8c16",
];

function loadGroups(): StockGroup[] {
  if (typeof window === "undefined") return DEFAULT_GROUPS;
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return JSON.parse(saved);
  } catch {}
  return DEFAULT_GROUPS;
}

export function useStockGroups() {
  const [groups, setGroups] = useState<StockGroup[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setGroups(loadGroups());
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(groups));
    }
  }, [groups, loaded]);

  const addGroup = useCallback((name: string) => {
    setGroups((prev) => [
      ...prev,
      {
        id: `group-${Date.now()}`,
        name,
        symbols: [],
        color: COLORS[prev.length % COLORS.length],
      },
    ]);
  }, []);

  const removeGroup = useCallback((id: string) => {
    setGroups((prev) => prev.filter((g) => g.id !== id));
  }, []);

  const addSymbolToGroup = useCallback(
    (groupId: string, symbol: string, name: string) => {
      setGroups((prev) =>
        prev.map((g) => {
          if (g.id !== groupId) return g;
          if (g.symbols.includes(symbol)) return g;
          return { ...g, symbols: [...g.symbols, symbol] };
        })
      );
    },
    []
  );

  const addSymbolToAll = useCallback((symbol: string, name: string) => {
    setGroups((prev) =>
      prev.map((g) => {
        if (g.id !== "all") return g;
        if (g.symbols.includes(symbol)) return g;
        return { ...g, symbols: [...g.symbols, symbol] };
      })
    );
  }, []);

  const removeSymbol = useCallback(
    (groupId: string, symbol: string) => {
      setGroups((prev) =>
        prev.map((g) => {
          // 从指定分组移除
          if (g.id === groupId) {
            return {
              ...g,
              symbols: g.symbols.filter((s) => s !== symbol),
            };
          }
          // 如果从"全部"移除，也要从所有其他分组移除
          if (groupId === "all") {
            return {
              ...g,
              symbols: g.symbols.filter((s) => s !== symbol),
            };
          }
          // 如果从非"全部"分组移除，同时从"全部"分组也移除
          if (g.id === "all") {
            return {
              ...g,
              symbols: g.symbols.filter((s) => s !== symbol),
            };
          }
          return g;
        })
      );
    },
    []
  );

  return {
    groups,
    addGroup,
    removeGroup,
    addSymbolToGroup,
    addSymbolToAll,
    removeSymbol,
    loaded,
  };
}
