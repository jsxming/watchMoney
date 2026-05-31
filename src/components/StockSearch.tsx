"use client";

import { useState, useCallback } from "react";
import { AutoComplete, Button, message } from "antd";
import { SearchOutlined, PlusOutlined } from "@ant-design/icons";
import type { StockInfo } from "@/types/stock";
import cStyles from "./StockSearch.module.less";

interface StockSearchProps {
  onAdd: (symbol: string, name: string) => void;
}

export default function StockSearch({ onAdd }: StockSearchProps) {
  const [options, setOptions] = useState<
    { value: string; label: React.ReactNode }[]
  >([]);
  const [searching, setSearching] = useState(false);
  const handleSearch = useCallback(async (query: string) => {
    if (!query || query.trim().length < 1) {
      setOptions([]);
      return;
    }

    setSearching(true);
    try {
      const res = await fetch(`/api/stocks/search?q=${encodeURIComponent(query)}`);
      const data = await res.json();

      if (data.results) {
        setOptions(
          data.results.map((stock: StockInfo) => ({
            value: stock.symbol,
            label: (
              <div className={cStyles.searchDropdown}>
                <div>
                  <span className={cStyles.searchDropdownCode}>{stock.symbol}</span>
                  <span className={cStyles.searchDropdownName}>{stock.name}</span>
                </div>
                <Button
                  size="small"
                  type="primary"
                  icon={<PlusOutlined />}
                  onClick={(e) => {
                    e.stopPropagation();
                    onAdd(stock.symbol, stock.name);
                  }}
                  className={cStyles.searchDropdownBtn}
                >
                  添加
                </Button>
              </div>
            ),
          }))
        );
      }
    } catch {
      message.error("搜索失败");
    } finally {
      setSearching(false);
    }
  }, [onAdd]);

  return (
    <AutoComplete
      className={cStyles.searchInput}
      options={options}
      onSearch={handleSearch}
      onSelect={() => { }}
      placeholder="输入股票代码或名称搜索…"
      prefix={<SearchOutlined />}
      allowClear
      notFoundContent={
        searching ? "搜索中…" : "输入关键词搜索股票"
      }
    />
  );
}