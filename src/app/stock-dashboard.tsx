"use client";

import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import {
  Layout,
  Typography,
  Card,
  Tag,
  Button,
  Input,
  Space,
  Modal,
  App,
  Spin,
  Empty,
  Popconfirm,
} from "antd";
import {
  SearchOutlined,
  PlusOutlined,
  BarChartOutlined,
  FolderAddOutlined,
  ReloadOutlined,
  CaretUpOutlined,
  CaretDownOutlined,
  DeleteOutlined,
} from "@ant-design/icons";
import type { StockQuote } from "@/types/stock";
import StockChart from "@/components/StockChart";
import IndexBar from "@/components/IndexBar";
import { useStockGroups } from "@/hooks/useStockGroups";

const { Header, Content } = Layout;
const { Title, Text } = Typography;

function getLevelColor(changePercent: number | undefined | null) {
  if (changePercent == null) return { bg: "#f5f5f5", text: "#333", border: "#e8e8e8" };
  const pct = changePercent * 100;
  if (pct >= 10) return { bg: "#b71c1c", text: "#fff", border: "#b71c1c" };
  if (pct >= 5) return { bg: "#d63030", text: "#fff", border: "#d63030" };
  if (pct >= 3) return { bg: "#eb3b3b", text: "#fff", border: "#eb3b3b" };
  if (pct > 0) return { bg: "#eb3b3bbb", text: "#fff", border: "#eb3b3b" };
  if (pct <= -10) return { bg: "#136b32", text: "#fff", border: "#136b32" };
  if (pct <= -5) return { bg: "#1e8a45", text: "#fff", border: "#1e8a45" };
  if (pct <= -3) return { bg: "#27aa5a", text: "#fff", border: "#27aa5a" };
  if (pct < 0) return { bg: "#27aa5abb", text: "#fff", border: "#27aa5a" };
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
    <Layout style={{ minHeight: "100vh", background: "#f5f5f5" }}>
      <Header style={{ background: "#fff", padding: "0 24px", display: "flex", alignItems: "center", justifyContent: "space-between", borderBottom: "1px solid #f0f0f0", height: 64 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <BarChartOutlined style={{ fontSize: 24, color: "#1677ff" }} />
          <Title level={4} style={{ margin: 0 }}>股票看板</Title>
        </div>
        <Space>
          <Input placeholder="搜索股票代码或名称…" prefix={<SearchOutlined />} value={searchText}
            onChange={(e) => handleSearch(e.target.value)} style={{ width: 320 }} allowClear />
          <Button icon={<FolderAddOutlined />} onClick={() => setGroupModalOpen(true)}>新建分组</Button>
          <Button icon={<ReloadOutlined />} onClick={fetchQuotes}>刷新</Button>
        </Space>
      </Header>

      <IndexBar />

      <Content style={{ padding: 24 }}>
        {/* ── 搜索结果 ── */}
        {searchText && (
          <div style={{ marginBottom: 16, padding: "12px 16px", background: "#fff", borderRadius: 8, border: "1px solid #f0f0f0" }}>
            <div style={{ fontSize: 13, color: "#888", marginBottom: 8, display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <span>添加到分组：</span>
              {userGroups.map((g) => (
                <Tag
                  key={g.id}
                  color={selectedGroupId === g.id ? g.color : undefined}
                  style={{
                    cursor: "pointer",
                    padding: "2px 10px",
                    fontSize: 12,
                    border: selectedGroupId === g.id ? `2px solid ${g.color}` : undefined,
                  }}
                  onClick={() => setSelectedGroupId(g.id)}
                >
                  {g.name}
                </Tag>
              ))}
              <span style={{ marginLeft: "auto" }}>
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
                    <Tag key={stock.symbol} style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "4px 10px", fontSize: 13 }}>
                      <strong>{stock.symbol}</strong>
                      <span style={{ color: "#888", fontSize: 12 }}>{stock.name}</span>
                      {added ? (
                        <Text type="secondary" style={{ fontSize: 11 }}>已添加</Text>
                      ) : (
                        <Button type="link" size="small" icon={<PlusOutlined />}
                          onClick={() => handleAddStock(stock.symbol, stock.name)}
                          style={{ padding: 0, height: 22 }}>添加</Button>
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
          <div style={{ textAlign: "center", padding: 80, background: "#fff", borderRadius: 8 }}>
            <Empty description="暂无股票，请在上方搜索并添加" image={Empty.PRESENTED_IMAGE_SIMPLE} />
          </div>
        ) : (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 16 }}>
            {userGroups.map((group) => {
              const syms = group.symbols;
              return (
                <Card
                  key={group.id}
                  title={
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <span style={{ display: "inline-block", width: 4, height: 16, borderRadius: 2, background: group.color }} />
                      <span>{group.name}</span>
                      <Tag style={{ margin: 0, fontSize: 11, lineHeight: "18px" }}>{syms.length} 只</Tag>
                      {loading && syms.length > 0 && <Spin size="small" />}
                    </div>
                  }
                  extra={
                    <Popconfirm title="确认删除该分组？" onConfirm={() => handleRemoveGroup(group.id)}
                      okText="删除" cancelText="取消">
                      <Button type="text" danger size="small" icon={<DeleteOutlined />} />
                    </Popconfirm>
                  }
                  style={{ width: 450, flex: "1 1 360px", minWidth: 400 }}
                  styles={{ body: { padding: 0 } }}
                >
                  {syms.length === 0 ? (
                    <div style={{ padding: "16px 0", textAlign: "center", color: "#ccc", fontSize: 13 }}>
                      此分组暂无股票
                    </div>
                  ) : (
                    <div>
                      {syms.map((sym, idx) => {
                        const q = quotes[sym];
                        const cp = q?.changePercent ?? 0;
                        const pct = cp * 100;
                        const level = getLevelColor(cp);
                        const isUp = cp >= 0;
                        return (
                          <div key={sym}
                            onClick={() => showChart(sym)}
                            style={{
                              display: "flex", alignItems: "center", padding: "10px 16px",
                              borderBottom: idx < syms.length - 1 ? "1px solid #f5f5f5" : "none",
                              cursor: "pointer", transition: "background 0.15s",
                            }}
                            onMouseEnter={(e) => (e.currentTarget.style.background = "#fafafa")}
                            onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                          >
                            <div style={{ width: 80, fontFamily: "monospace", fontWeight: 600, fontSize: 14 }}>{sym}</div>
                            <div style={{ flex: 1, fontSize: 14, color: "#555", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{q?.name || sym}</div>
                            <div style={{ width: 80, textAlign: "right", fontWeight: 600, fontSize: 14, fontVariantNumeric: "tabular-nums", color: level.border }}>{q?.price != null ? q.price.toFixed(2) : "-"}</div>
                            <div style={{ width: 70, textAlign: "right", fontSize: 12, fontVariantNumeric: "tabular-nums", color: isUp ? "#eb3b3b" : "#27aa5a" }}>
                              {q?.change != null ? `${q.change >= 0 ? "+" : ""}${q.change.toFixed(2)}` : "-"}
                            </div>
                            <div style={{ width: 70, textAlign: "right", padding: "2px 6px", borderRadius: 4, fontSize: 12, fontWeight: 600, color: "#fff", background: level.bg, marginLeft: 8 }}>
                              {isUp ? "+" : ""}{pct.toFixed(2)}%
                            </div>
                            <Popconfirm title="从分组移除？" onConfirm={() => handleRemoveSymbolFromGroup(group.id, sym)}
                              okText="移除" cancelText="取消">
                              <Button type="text" danger size="small" icon={<DeleteOutlined />}
                                onClick={(e) => e.stopPropagation()} style={{ marginLeft: 6, color: "#ccc" }} />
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
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 0, marginTop: 16, fontSize: 11, color: "#888" }}>
            <span style={{ marginRight: 8 }}>跌</span>
            {[-10, -5, -3, 0, 3, 5, 10].map((v) => {
              const c = getLevelColor(v / 100);
              return <div key={v} style={{ width: 28, height: 12, background: c.bg }} />;
            })}
            <span style={{ marginLeft: 8 }}>涨</span>
            <span style={{ marginLeft: 16, color: "#bbb" }}>{"<-10% | -5% | -3% | 0% | 3% | 5% | 10%->"}</span>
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
