"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import {
  Layout,
  Typography,
  Card,
  Table,
  Tag,
  Button,
  Input,
  Space,
  Select,
  Modal,
  message,
  Spin,
  Popconfirm,
  Statistic,
  Row,
  Col,
  Tooltip,
  Empty,
} from "antd";
import {
  SearchOutlined,
  PlusOutlined,
  DeleteOutlined,
  BarChartOutlined,
  FolderAddOutlined,
  FolderOpenOutlined,
  ReloadOutlined,
  CaretUpOutlined,
  CaretDownOutlined,
  MinusCircleOutlined,
} from "@ant-design/icons";
import type { StockQuote } from "@/types/stock";
import StockChart from "@/components/StockChart";
import { useStockGroups } from "@/hooks/useStockGroups";

const { Header, Content } = Layout;
const { Title, Text } = Typography;

export default function StockDashboard() {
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
  const [addToGroupModal, setAddToGroupModal] = useState(false);
  const [pendingSymbol, setPendingSymbol] = useState<{ symbol: string; name: string } | null>(null);
  const debounceRef = useRef<NodeJS.Timeout | null>(null);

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

  // Search stocks
  const handleSearch = useCallback(async (query: string) => {
    setSearchText(query);
    if (!query || query.trim().length < 1) {
      setSearchResults([]);
      return;
    }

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
  }, []);

  // Add stock to group
  const handleAddStock = (symbol: string, name: string) => {
    const group = groups.find((g) => g.id === activeGroup);
    if (!group) return;

    if (group.symbols.includes(symbol)) {
      message.info(`"${symbol}" 已在当前分组中`);
      return;
    }

    if (activeGroup === "all") {
      addSymbolToAll(symbol, name);
    } else {
      addSymbolToGroup(activeGroup, symbol, name);
    }
    addSymbolToAll(symbol, name);
    message.success(`已添加 ${symbol}`);
    setSearchText("");
    setSearchResults([]);
  };

  // Add stock to specific group
  const handleAddToGroup = (symbol: string, name: string, groupId: string) => {
    addSymbolToGroup(groupId, symbol, name);
    addSymbolToAll(symbol, name);
    message.success(`已添加到分组`);
    setAddToGroupModal(false);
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

  const formatValue = (v: number | undefined | null, decimals = 2) => {
    if (v == null) return "-";
    return v.toFixed(decimals);
  };

  const columns = [
    {
      title: "代码",
      dataIndex: "symbol",
      key: "symbol",
      width: 100,
      render: (symbol: string) => (
        <Text strong style={{ cursor: "pointer" }} onClick={() => showChart(symbol)}>
          {symbol}
        </Text>
      ),
    },
    {
      title: "名称",
      dataIndex: "name",
      key: "name",
      width: 180,
      ellipsis: true,
    },
    {
      title: "现价",
      dataIndex: "price",
      key: "price",
      width: 120,
      align: "right" as const,
      render: (price: number, record: StockQuote) => (
        <span style={{ color: record.change >= 0 ? "#22c55e" : "#ef4444", fontWeight: 600 }}>
          {formatValue(price)}
        </span>
      ),
    },
    {
      title: "涨跌幅",
      dataIndex: "changePercent",
      key: "changePercent",
      width: 120,
      align: "right" as const,
      render: (cp: number, record: StockQuote) => {
        const isUp = record.change >= 0;
        return (
          <Tag
            color={isUp ? "success" : "error"}
            style={{ fontSize: 13, padding: "2px 8px" }}
          >
            {isUp ? <CaretUpOutlined /> : <CaretDownOutlined />}
            {" "}
            {isUp ? "+" : ""}
            {(cp * 100).toFixed(2)}%
          </Tag>
        );
      },
    },
    {
      title: "涨跌额",
      dataIndex: "change",
      key: "change",
      width: 100,
      align: "right" as const,
      render: (change: number) => (
        <span style={{ color: change >= 0 ? "#22c55e" : "#ef4444" }}>
          {change >= 0 ? "+" : ""}
          {formatValue(change)}
        </span>
      ),
    },
    {
      title: "昨收",
      dataIndex: "previousClose",
      key: "previousClose",
      width: 100,
      align: "right" as const,
      render: (v: number) => formatValue(v),
    },
    {
      title: "今开",
      dataIndex: "open",
      key: "open",
      width: 100,
      align: "right" as const,
      render: (v: number) => formatValue(v),
    },
    {
      title: "最高",
      dataIndex: "dayHigh",
      key: "dayHigh",
      width: 100,
      align: "right" as const,
      render: (v: number) => formatValue(v),
    },
    {
      title: "最低",
      dataIndex: "dayLow",
      key: "dayLow",
      width: 100,
      align: "right" as const,
      render: (v: number) => formatValue(v),
    },
    {
      title: "操作",
      key: "action",
      width: 80,
      render: (_: any, record: StockQuote) => (
        <Popconfirm
          title="确认移除该股票？"
          onConfirm={() => handleRemoveStock(record.symbol)}
        >
          <Tooltip title="从分组移除">
            <Button
              type="text"
              danger
              icon={<MinusCircleOutlined />}
            />
          </Tooltip>
        </Popconfirm>
      ),
    },
  ];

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

        {/* Stock table */}
        <Card
          title={
            <Space>
              <span style={{ fontSize: 16, fontWeight: 600 }}>
                {activeGroupObj?.name ?? "全部股票"}
              </span>
              <Tag>{activeSymbols.length} 只</Tag>
              {loading && <Spin size="small" />}
            </Space>
          }
          extra={
            activeSymbols.length > 0 && (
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
                          ? "#22c55e"
                          : "#ef4444",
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
            )
          }
        >
          {activeSymbols.length === 0 ? (
            <Empty
              description={
                <Space orientation="vertical" align="center">
                  <Text type="secondary">暂无股票，请在上方搜索并添加</Text>
                </Space>
              }
              image={Empty.PRESENTED_IMAGE_SIMPLE}
            />
          ) : (
            <Table
              dataSource={activeSymbols.map((sym) => ({
                ...quotes[sym],
                symbol: sym,
                name: quotes[sym]?.name ?? sym,
                key: sym,
              }))}
              columns={columns}
              pagination={false}
              size="middle"
              loading={false}
              scroll={{ x: 1100 }}
            />
          )}
        </Card>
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
