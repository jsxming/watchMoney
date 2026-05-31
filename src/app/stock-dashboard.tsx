"use client";

import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import {
  Layout, Typography, Card, Tag, Button, Input, Space, Modal, App, Spin, Empty, Popconfirm,
} from "antd";
import {
  SearchOutlined, PlusOutlined, BarChartOutlined, FolderAddOutlined,
  ReloadOutlined, CaretUpOutlined, CaretDownOutlined, DeleteOutlined,
} from "@ant-design/icons";
import type { StockQuote } from "@/types/stock";
import StockChart from "@/components/StockChart";
import IndexBar from "@/components/IndexBar";
import { useStockGroups } from "@/hooks/useStockGroups";
import styles from "./stock.module.less";
import cx from "classnames";

const { Header, Content } = Layout;
const { Title, Text } = Typography;

const U = { up: "#eb3b3b", down: "#27aa5a" };

/** 4-level color */
function getLevelColor(pct: number | undefined | null) {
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

export default function StockDashboard() {
  const { message } = App.useApp();
  const {
    groups,
    addGroup,
    removeGroup,
    addSymbolToGroup,
    addSymbolToAll,
    removeSymbol,
    loaded,
  } = useStockGroups();

  const [quotes, setQuotes] = useState<Record<string, StockQuote>>({});
  const [loading, setLoading] = useState(false);
  const [chartSymbol, setChartSymbol] = useState<string | null>(null);
  const [chartVisible, setChartVisible] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);

  // ── 选中默认分组（第一个非all分组，或null） ──
  const userGroups = useMemo(() => groups.filter((g) => g.id !== "all"), [groups]);
  const targetGroup = useMemo(
    () => groups.find((g) => g.id === selectedGroupId) || userGroups[0] || null,
    [groups, selectedGroupId, userGroups]
  );

  // ── 默认选中第一个分组 ──
  useEffect(() => {
    if (loaded && userGroups.length > 0 && !selectedGroupId) {
      setSelectedGroupId(userGroups[0].id);
    }
  }, [loaded, userGroups, selectedGroupId]);

  // ── 收集所有分组的股票（去重） ──
  const allSymbols = useMemo(
    () => Array.from(new Set(groups.flatMap((g) => g.symbols))),
    [groups]
  );

  // ── 拉取行情 ──
  const fetchQuotes = useCallback(async () => {
    if (allSymbols.length === 0) { setQuotes({}); return; }
    setLoading(true);
    try {
      const controller = new AbortController();
      const res = await fetch(`/api/stocks/quote?symbols=${allSymbols.join(",")}`, {
        signal: AbortSignal.timeout(8000),
      });
      const data = await res.json();
      if (data.results) {
        const map: Record<string, StockQuote> = {};
        data.results.forEach((q: StockQuote) => { map[q.symbol] = q; });
        setQuotes(map);
      }
    } catch {
      if (allSymbols.length > 0) {
        message.warning("行情获取失败，下次自动重试");
      }
    }
    finally { setLoading(false); }
  }, [allSymbols]);

  useEffect(() => { if (loaded) fetchQuotes(); }, [loaded, fetchQuotes]);
  useEffect(() => {
    if (!loaded || allSymbols.length === 0) return;
    const t = setInterval(fetchQuotes, 30000);
    return () => clearInterval(t);
  }, [loaded, fetchQuotes, allSymbols.length]);

  // ── 搜索（300ms防抖） ──
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isFetchingRef = useRef(false);
  const handleSearch = useCallback((query: string) => {
    setSearchText(query);
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    if (!query || query.trim().length < 1) { setSearchResults([]); setSearching(false); return; }
    searchTimerRef.current = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/stocks/search?q=${encodeURIComponent(query)}`);
        const data = await res.json();
        setSearchResults(data.results ?? []);
      } catch { setSearchResults([]); }
      finally { setSearching(false); }
    }, 300);
  }, []);

  // ── 添加股票到选中的目标分组 ──
  const handleAddStock = (symbol: string, name: string) => {
    // 同时添加到"全部"和选中的分组
    addSymbolToAll(symbol, name);
    if (targetGroup && targetGroup.id !== "all") {
      addSymbolToGroup(targetGroup.id, symbol, name);
    }
    message.success(`已添加 ${symbol} 到 ${targetGroup?.name ?? "全部"}`);
    setSearchText("");
    setSearchResults([]);
  };

  // ── 新建分组 ──
  const handleCreateGroup = () => {
    if (!newGroupName.trim()) { message.warning("请输入分组名称"); return; }
    addGroup(newGroupName.trim());
    setNewGroupName("");
    setGroupModalOpen(false);
    message.success("分组已创建");
  };

  // ── 删除分组 ──
  const handleRemoveGroup = (id: string) => {
    removeGroup(id);
    message.success("分组已删除");
  };

  // ── 从分组移除股票 ──
  const handleRemoveSymbolFromGroup = (groupId: string, symbol: string) => {
    removeSymbol(groupId, symbol);
    message.success(`已移除 ${symbol}`);
  };

  // ── 显示K线图 ──
  const showChart = (symbol: string) => {
    setChartSymbol(symbol);
    setChartVisible(true);
  };


  return (
    <Layout className={styles.layout}>
      <Header className={styles.header}>
        <div className={styles.headerLeft}>
          <BarChartOutlined className={styles.headerLogo} />
          <Title level={4} className={styles.headerTitle}>股票看板</Title>
        </div>
        <Space>
          <Input placeholder="搜索股票代码或名称…" prefix={<SearchOutlined />} value={searchText}
            onChange={(e) => handleSearch(e.target.value)} className={styles.searchInput} allowClear />
          <Button icon={<FolderAddOutlined />} onClick={() => setGroupModalOpen(true)}>新建分组</Button>
          <Button icon={<ReloadOutlined />} onClick={fetchQuotes}>刷新</Button>
        </Space>
      </Header>

      <IndexBar />

      <Content className={styles.content}>
        {/* ── 搜索结果 ── */}
        {searchText && (
          <div className={styles.searchPanel}>
            <div className={styles.searchHeader}>
              <span className={styles.searchGroupLabel}>添加到分组：</span>
              {userGroups.map((g) => (
                <Tag
                  key={g.id}
                  color={selectedGroupId === g.id ? g.color : undefined}
                  className={cx(styles.searchGroupTag, {
                    [styles.searchGroupTagActive]: selectedGroupId === g.id,
                  })}
                  style={{ borderColor: selectedGroupId === g.id ? g.color : undefined }}
                  onClick={() => setSelectedGroupId(g.id)}
                >
                  {g.name}
                </Tag>
              ))}
              <span className={styles.searchResultsRight}>
                搜索结果 {searching && <Spin size="small" />}
              </span>
            </div>
            {searchResults.length === 0 && !searching ? (
              <Empty description="未找到匹配的股票" image={Empty.PRESENTED_IMAGE_SIMPLE} />
            ) : (
              <Space wrap size={[8, 8]}>
                {searchResults.map((stock) => {
                  const added = allSymbols.includes(stock.symbol);
                  return (
                    <Tag key={stock.symbol} className={styles.searchResultTag}>
                      <strong>{stock.symbol}</strong>
                      <span className={styles.searchResultName}>{stock.name}</span>
                      {added ? (
                        <Text type="secondary" className={styles.searchResultAdded}>已添加</Text>
                      ) : (
                        <Button type="link" size="small" icon={<PlusOutlined />}
                          onClick={() => handleAddStock(stock.symbol, stock.name)}
                          className={styles.addBtn}>添加</Button>
                      )}
                    </Tag>
                  );
                })}
              </Space>
            )}
          </div>
        )}

        {/* ── 所有分组 Flex 平铺 ── */}
        {allSymbols.length === 0 ? (
          <div className={styles.emptyState}>
            <Empty description="暂无股票，请在上方搜索并添加" image={Empty.PRESENTED_IMAGE_SIMPLE} />
          </div>
        ) : (
          <div className={styles.groupsContainer}>
            {userGroups.map((group) => {
              const syms = group.symbols;
              return (
                <Card
                  key={group.id}
                  title={
                    <div className={styles.cardTitle}>
                      <span className={styles.cardColorBar} style={{ background: group.color }} />
                      <span className={styles.cardGroupName}>{group.name}</span>
                      <Tag className={styles.cardCountTag}>{syms.length} 只</Tag>
                      {loading && syms.length > 0 && <Spin size="small" />}
                    </div>
                  }
                  extra={
                    <Popconfirm title="确认删除该分组？" onConfirm={() => handleRemoveGroup(group.id)}
                      okText="删除" cancelText="取消">
                      <Button type="text" danger size="small" icon={<DeleteOutlined />} />
                    </Popconfirm>
                  }
                  className={styles.groupCard}
                  styles={{ body: { padding: 0 } }}
                >
                  {syms.length === 0 ? (
                    <div className={styles.emptyGroup}>此分组暂无股票</div>
                  ) : (
                    <div>
                      {syms.map((sym, idx) => {
                        const q = quotes[sym];
                        const cp = q?.changePercent ?? 0;
                        const pct = cp * 100;
                        const level = getLevelColor(cp);
                        const isUp = cp >= 0;
                        return (
                          <div key={sym} className={cx(styles.stockItem, {
                            [styles.stockItemLast]: idx >= syms.length - 1,
                          })}
                          >
                            <div onClick={() => showChart(sym)}>
                              <div className={styles.stockName}>{q?.name || sym}</div>
                              <div className={styles.stockCode}>{sym}</div>
                            </div>

                            <div className={styles.stockPrice} style={{ color: level.border }}>
                              {q?.price != null ? q.price.toFixed(2) : "-"}
                            </div>
                            <div className={styles.stockChange} style={{ color: isUp ? U.up : U.down }}>
                              {q?.change != null ? `${q.change >= 0 ? "+" : ""}${q.change.toFixed(2)}` : "-"}
                            </div>
                            <div className={styles.stockPercent} style={{ background: level.bg, color: level.text }}>
                              {isUp ? "+" : ""}{pct.toFixed(2)}%
                            </div>
                            <Popconfirm title="从分组移除？" onConfirm={() => handleRemoveSymbolFromGroup(group.id, sym)}
                              okText="移除" cancelText="取消">
                              <Button type="text" danger size="small" icon={<DeleteOutlined />}
                                onClick={(e) => e.stopPropagation()} className={styles.stockRemoveBtn} />
                            </Popconfirm>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )}

        {/* ── 颜色图例 ── */}
        {allSymbols.length > 0 && (
          <div className={styles.legend}>
            <span className={styles.legendLabel}>跌</span>
            {[-10, -5, -3, 0, 3, 5, 10].map((v) => {
              const c = getLevelColor(v / 100);
              return <div key={v} className={styles.legendBlock} style={{ background: c.bg, borderColor: c.border }} />;
            })}
            <span className={styles.legendLabelRight}>涨</span>
            <span className={styles.legendRange}>{"<-10% | -5% | -3% | 0% | 3% | 5% | 10%->"}</span>
          </div>
        )}
      </Content>

      <StockChart symbol={chartSymbol} visible={chartVisible}
        onClose={() => { setChartVisible(false); setChartSymbol(null); }} />

      <Modal title="新建分组" open={groupModalOpen} onOk={handleCreateGroup}
        onCancel={() => setGroupModalOpen(false)} okText="创建" cancelText="取消">
        <Input placeholder="输入分组名称" value={newGroupName}
          onChange={(e) => setNewGroupName(e.target.value)} onPressEnter={handleCreateGroup} />
      </Modal>
    </Layout>
  );
}