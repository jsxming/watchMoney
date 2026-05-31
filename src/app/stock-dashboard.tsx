"use client";

import { useState, useEffect, useCallback, useRef } from "react";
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
  Statistic,
  Row,
  Col,
  Empty,
} from "antd";
import {
  SearchOutlined,
  PlusOutlined,
  BarChartOutlined,
  FolderAddOutlined,
  FolderOpenOutlined,
  ReloadOutlined,
  CaretUpOutlined,
  CaretDownOutlined,
  SmallDashOutlined,
} from "@ant-design/icons";
import type { StockQuote } from "@/types/stock";
import StockChart from "@/components/StockChart";
import IndexBar from "@/components/IndexBar";
import { useStockGroups } from "@/hooks/useStockGroups";

const { Header, Content } = Layout;
const { Title, Text } = Typography;

/** ── 4级涨跌颜色 ── */
function getLevelColor(changePercent: number | undefined | null) {
  if (changePercent == null) return { bg: "#f5f5f5", text: "#333", border: "#e8e8e8" };
  const pct = changePercent * 100; // 转为百分数
  if (pct >= 10) return { bg: "#b71c1c", text: "#fff", border: "#b71c1c" };       // 涨停
  if (pct >= 5)  return { bg: "#d63030", text: "#fff", border: "#d63030" };       // >=5% <10%
  if (pct >= 3)  return { bg: "#eb3b3b", text: "#fff", border: "#eb3b3b" };       // >=3% <5%
  if (pct > 0)   return { bg: "#eb3b3bbb", text: "#fff", border: "#eb3b3b" };     // <3% 涨
  if (pct <= -10) return { bg: "#136b32", text: "#fff", border: "#136b32" };      // 跌停
  if (pct <= -5) return { bg: "#1e8a45", text: "#fff", border: "#1e8a45" };       // >=5% <10%
  if (pct <= -3) return { bg: "#27aa5a", text: "#fff", border: "#27aa5a" };       // >=3% <5%
  if (pct < 0)   return { bg: "#27aa5abb", text: "#fff", border: "#27aa5a" };     // <3% 跌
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

  const [activeGroup, setActiveGroup] = useState("all");
  const [quotes, setQuotes] = useState<Record<string, StockQuote>>({});
  const [loading, setLoading] = useState(false);
  const [chartSymbol, setChartSymbol] = useState<string | null>(null);
  const [chartVisible, setChartVisible] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");
  const [hoveredSymbol, setHoveredSymbol] = useState<string | null>(null);

  const activeSymbols = groups.find((g) => g.id === activeGroup)?.symbols ?? [];

  // Fetch quotes
  const fetchQuotes = useCallback(async () => {
    if (activeSymbols.length === 0) {
      setQuotes({});
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(
        `/api/stocks/quote?symbols=${activeSymbols.join(",")}`
      );
      const data = await res.json();
      if (data.results) {
        const map: Record<string, StockQuote> = {};
        data.results.forEach((q: StockQuote) => {
          map[q.symbol] = q;
        });
        setQuotes(map);
      }
    } catch {
      message.error("获取行情失败");
    } finally {
      setLoading(false);
    }
  }, [activeSymbols]);

  useEffect(() => {
    if (loaded) {
      fetchQuotes();
    }
  }, [loaded, activeGroup, fetchQuotes]);

  // Auto refresh every 30s
  useEffect(() => {
    if (!loaded || activeSymbols.length === 0) return;
    const timer = setInterval(fetchQuotes, 30000);
    return () => clearInterval(timer);
  }, [loaded, fetchQuotes, activeSymbols.length]);

  // Search stocks (带防抖)
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handleSearch = useCallback((query: string) => {
    setSearchText(query);

    // 清除之前的定时器
    if (searchTimerRef.current) {
      clearTimeout(searchTimerRef.current);
    }

    if (!query || query.trim().length < 1) {
      setSearchResults([]);
      setSearching(false);
      return;
    }

    // 防抖 300ms
    searchTimerRef.current = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(
          `/api/stocks/search?q=${encodeURIComponent(query)}`
        );
        const data = await res.json();
        setSearchResults(data.results ?? []);
      } catch {
        setSearchResults([]);
      } finally {
        setSearching(false);
      }
    }, 300);
  }, []);

  // Add stock to group
  const handleAddStock = (symbol: string, name: string) => {
    const group = groups.find((g) => g.id === activeGroup);
    if (!group) return;

    if (group.symbols.includes(symbol)) {
      message.info(`"${symbol}" 已在当前分组中`);
      return;
    }

    // 添加到当前分组（如果是"全部"分组则只添加一次）
    if (activeGroup === "all") {
      addSymbolToAll(symbol, name);
    } else {
      addSymbolToGroup(activeGroup, symbol, name);
      // 同时确保"全部"分组也有
      const allGroup = groups.find((g) => g.id === "all");
      if (allGroup && !allGroup.symbols.includes(symbol)) {
        addSymbolToAll(symbol, name);
      }
    }
    message.success(`已添加 ${symbol}`);
    setSearchText("");
    setSearchResults([]);
  };

  // Create group
  const handleCreateGroup = () => {
    if (!newGroupName.trim()) {
      message.warning("请输入分组名称");
      return;
    }
    addGroup(newGroupName.trim());
    setNewGroupName("");
    setGroupModalOpen(false);
    message.success("分组已创建");
  };

  // Remove stock
  const handleRemoveStock = (symbol: string) => {
    removeSymbol(activeGroup, symbol);
    message.success(`已移除 ${symbol}`);
  };

  // Show chart
  const showChart = (symbol: string) => {
    setChartSymbol(symbol);
    setChartVisible(true);
  };

  const activeGroupObj = groups.find((g) => g.id === activeGroup);

  return (
    <Layout style={{ minHeight: "100vh", background: "#f5f5f5" }}>
      <Header
        style={{
          background: "#fff",
          padding: "0 24px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          borderBottom: "1px solid #f0f0f0",
          height: 64,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <BarChartOutlined style={{ fontSize: 24, color: "#1677ff" }} />
          <Title level={4} style={{ margin: 0 }}>
            股票看板
          </Title>
        </div>

        <Space>
          <Input
            placeholder="搜索股票代码或名称…"
            prefix={<SearchOutlined />}
            value={searchText}
            onChange={(e) => handleSearch(e.target.value)}
            style={{ width: 320 }}
            allowClear
          />
          <Button
            icon={<FolderAddOutlined />}
            onClick={() => setGroupModalOpen(true)}
          >
            新建分组
          </Button>
          <Button icon={<ReloadOutlined />} onClick={fetchQuotes}>
            刷新
          </Button>
        </Space>
      </Header>

      <IndexBar />

      <Content style={{ padding: 24 }}>
        {/* Search results dropdown */}
        {searchText && (
          <Card
            size="small"
            style={{ marginBottom: 16 }}
            title={
              <Text type="secondary">
                搜索结果 {searching && <Spin size="small" style={{ marginLeft: 8 }} />}
              </Text>
            }
          >
            {searchResults.length === 0 && !searching ? (
              <Empty description="未找到匹配的股票" image={Empty.PRESENTED_IMAGE_SIMPLE} />
            ) : (
              <Row gutter={[12, 12]}>
                {searchResults.map((stock) => {
                  const alreadyAdded = activeSymbols.includes(stock.symbol);
                  return (
                    <Col key={stock.symbol} xs={24} sm={12} md={8} lg={6}>
                      <Card
                        size="small"
                        hoverable
                        actions={
                          alreadyAdded
                            ? [<Text type="secondary">已添加</Text>]
                            : [
                              <Button
                                type="link"
                                icon={<PlusOutlined />}
                                onClick={() => handleAddStock(stock.symbol, stock.name)}
                              >
                                添加到当前分组
                              </Button>,
                            ]
                        }
                      >
                        <Card.Meta
                          title={
                            <Space>
                              <Text strong>{stock.symbol}</Text>
                              <Tag>{stock.exchange}</Tag>
                            </Space>
                          }
                          description={
                            <Text ellipsis>{stock.name || "—"}</Text>
                          }
                        />
                      </Card>
                    </Col>
                  );
                })}
              </Row>
            )}
          </Card>
        )}

        {/* Group tabs */}
        <Card
          size="small"
          style={{ marginBottom: 16 }}
          styles={{ body: { padding: "8px 16px" } }}
        >
          <Space wrap>
            <FolderOpenOutlined style={{ fontSize: 16, color: "#1677ff" }} />
            {groups
              .filter((g) => g.id !== "all")
              .map((group) => (
                <Tag
                  key={group.id}
                  color={group.id === activeGroup ? group.color : undefined}
                  style={{
                    cursor: "pointer",
                    padding: "4px 12px",
                    fontSize: 13,
                    border: group.id === activeGroup ? `2px solid ${group.color}` : undefined,
                  }}
                  onClick={() => setActiveGroup(group.id)}
                  closable={group.id !== "watchlist"}
                  onClose={() => removeGroup(group.id)}
                >
                  {group.name} ({group.symbols.length})
                </Tag>
              ))}
          </Space>
        </Card>

        {/* ─── 矩形卡片网格（替代Table） ─── */}
        <div style={{ marginBottom: 16 }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 12,
            }}
          >
            <Space>
              <span style={{ fontSize: 16, fontWeight: 600 }}>
                {activeGroupObj?.name ?? "全部股票"}
              </span>
              <Tag>{activeSymbols.length} 只</Tag>
              {loading && <Spin size="small" />}
            </Space>

            {activeSymbols.length > 0 && (
              <Space>
                <Statistic
                  value={
                    activeSymbols.reduce((sum, sym) => {
                      const q = quotes[sym];
                      return sum + (q?.changePercent ?? 0);
                    }, 0) /
                    (activeSymbols.length || 1) *
                    100
                  }
                  precision={2}
                  suffix="%"
                  styles={{
                    content: {
                      fontSize: 16,
                      color:
                        activeSymbols.reduce((sum, sym) => {
                          const q = quotes[sym];
                          return sum + (q?.changePercent ?? 0);
                        }, 0) >= 0
                          ? "#eb3b3b"
                          : "#27aa5a",
                    },
                  }}
                  prefix={
                    activeSymbols.reduce((sum, sym) => {
                      const q = quotes[sym];
                      return sum + (q?.changePercent ?? 0);
                    }, 0) >= 0 ? (
                      <CaretUpOutlined />
                    ) : (
                      <CaretDownOutlined />
                    )
                  }
                />
                <Text type="secondary">平均涨跌幅</Text>
              </Space>
            )}
          </div>

          {activeSymbols.length === 0 ? (
            <Card>
              <Empty
                description={
                  <Space orientation="vertical" align="center">
                    <Text type="secondary">暂无股票，请在上方搜索并添加</Text>
                  </Space>
                }
                image={Empty.PRESENTED_IMAGE_SIMPLE}
              />
            </Card>
          ) : (
            <Row gutter={[12, 12]}>
              {activeSymbols.map((sym) => {
                const q = quotes[sym];
                const cp = q?.changePercent ?? 0;
                const pct = cp * 100;
                const level = getLevelColor(cp);
                const isHovered = hoveredSymbol === sym;

                return (
                  <Col key={sym} xs={12} sm={8} md={6} lg={4} xl={4}>
                    <div
                      onClick={() => showChart(sym)}
                      onMouseEnter={() => setHoveredSymbol(sym)}
                      onMouseLeave={() => setHoveredSymbol(null)}
                      style={{
                        background: isHovered ? level.bg : "#fff",
                        borderRadius: 8,
                        border: `1px solid ${isHovered ? level.border : "#f0f0f0"}`,
                        padding: "14px 12px",
                        cursor: "pointer",
                        transition: "all 0.2s ease",
                        transform: isHovered ? "translateY(-2px)" : "none",
                        boxShadow: isHovered
                          ? `0 4px 12px ${level.border}44`
                          : "none",
                        position: "relative",
                        overflow: "hidden",
                      }}
                    >
                      {/* 涨跌背景条（顶部色条） */}
                      <div
                        style={{
                          position: "absolute",
                          top: 0,
                          left: 0,
                          right: 0,
                          height: 3,
                          background: level.bg,
                        }}
                      />

                      {/* 删除按钮 */}
                      <div
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRemoveStock(sym);
                        }}
                        style={{
                          position: "absolute",
                          top: 6,
                          right: 8,
                          color: "#ccc",
                          fontSize: 12,
                          cursor: "pointer",
                          lineHeight: 1,
                          display: isHovered ? "block" : "none",
                        }}
                      >
                        ✕
                      </div>

                      {/* 代码 + 名称 */}
                      <div style={{ marginBottom: 8 }}>
                        <div
                          style={{
                            fontWeight: 700,
                            fontSize: 14,
                            color: level.text === "#fff" ? "#fff" : "#333",
                            fontFamily: "monospace",
                          }}
                        >
                          {sym}
                        </div>
                        <div
                          style={{
                            fontSize: 11,
                            color: "#999",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                            marginTop: 2,
                          }}
                        >
                          {q?.name || sym}
                        </div>
                      </div>

                      {/* 价格 */}
                      <div
                        style={{
                          fontSize: 20,
                          fontWeight: 700,
                          fontVariantNumeric: "tabular-nums",
                          marginBottom: 2,
                        }}
                      >
                        <span style={{ color: level.text === "#fff" ? "#fff" : level.bg }}>
                          {q?.price != null ? q.price.toFixed(2) : "-"}
                        </span>
                      </div>

                      {/* 涨跌幅 */}
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 4,
                        }}
                      >
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 2,
                            padding: "1px 6px",
                            borderRadius: 4,
                            fontSize: 13,
                            fontWeight: 600,
                            color: "#fff",
                            background: level.bg,
                          }}
                        >
                          {cp >= 0 ? (
                            <CaretUpOutlined />
                          ) : (
                            <CaretDownOutlined />
                          )}
                          {cp >= 0 ? "+" : ""}
                          {pct.toFixed(2)}%
                        </span>
                        <span
                          style={{
                            fontSize: 11,
                            color: "#aaa",
                          }}
                        >
                          {q?.change != null
                            ? `${q.change >= 0 ? "+" : ""}${q.change.toFixed(2)}`
                            : "-"}
                        </span>
                      </div>
                    </div>
                  </Col>
                );
              })}
            </Row>
          )}
        </div>
      </Content>

      {/* Stock chart modal */}
      <StockChart
        symbol={chartSymbol}
        visible={chartVisible}
        onClose={() => {
          setChartVisible(false);
          setChartSymbol(null);
        }}
      />

      {/* Create group modal */}
      <Modal
        title="新建分组"
        open={groupModalOpen}
        onOk={handleCreateGroup}
        onCancel={() => setGroupModalOpen(false)}
        okText="创建"
        cancelText="取消"
      >
        <Input
          placeholder="输入分组名称"
          value={newGroupName}
          onChange={(e) => setNewGroupName(e.target.value)}
          onPressEnter={handleCreateGroup}
        />
      </Modal>
    </Layout>
  );
}
