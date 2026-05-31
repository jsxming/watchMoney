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
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (error) {
    console.warn("Failed to load stock groups from localStorage:", error);
  }
  return DEFAULT_GROUPS;
}

export function useStockGroups() {
  const [groups, setGroups] = useState<StockGroup[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const savedGroups = loadGroups();
    setGroups(savedGroups);
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded && groups.length > 0) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(groups));
      } catch (error) {
        console.warn("Failed to save stock groups to localStorage:", error);
      }
    }
  }, [groups, loaded]);

  const addGroup = useCallback((name: string) => {
    if (!name.trim()) return;
    setGroups((prev) => [
      ...prev,
      {
        id: `group-${Date.now()}`,
        name: name.trim(),
        symbols: [],
        color: COLORS[prev.length % COLORS.length],
      },
    ]);
  }, []);

  const removeGroup = useCallback((id: string) => {
    if (id === "all") return;
    setGroups((prev) => prev.filter((g) => g.id !== id));
  }, []);

  const addSymbolToGroup = useCallback(
    (groupId: string, symbol: string, name: string) => {
      if (!symbol.trim() || !groupId) return;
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

  const addSymbolToAll = useCallback((symbol: string) => {
    if (!symbol.trim()) return;
    addSymbolToGroup("all", symbol, "");
  }, [addSymbolToGroup]);

  const removeSymbol = useCallback(
    (groupId: string, symbol: string) => {
      if (!symbol.trim() || !groupId) return;
      
      setGroups((prev) => {
        const isRemovingFromAll = groupId === "all";
        
        return prev.map((g) => {
          if (!g.symbols.includes(symbol)) return g;
          
          if (isRemovingFromAll) {
            return { ...g, symbols: g.symbols.filter((s) => s !== symbol) };
          }
          
          if (g.id === groupId || g.id === "all") {
            return { ...g, symbols: g.symbols.filter((s) => s !== symbol) };
          }
          
          return g;
        }).filter((g) => g.id === "all" || g.symbols.length > 0);
      });
    },
    []
  );

  const moveSymbol = useCallback(
    (fromGroupId: string, toGroupId: string, symbol: string) => {
      if (!symbol.trim() || !fromGroupId || !toGroupId) return;
      if (fromGroupId === toGroupId) return;
      
      setGroups((prev) => {
        const symbolName = "";
        
        return prev.map((g) => {
          if (g.id === fromGroupId) {
            const index = g.symbols.indexOf(symbol);
            if (index !== -1) {
              return { ...g, symbols: g.symbols.filter((s) => s !== symbol) };
            }
          }
          
          if (g.id === toGroupId) {
            if (!g.symbols.includes(symbol)) {
              return { ...g, symbols: [...g.symbols, symbol] };
            }
          }
          
          return g;
        }).filter((g) => g.id === "all" || g.symbols.length > 0);
      });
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
    moveSymbol,
    loaded,
  };
}