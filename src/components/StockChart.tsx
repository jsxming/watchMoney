"use client";

import { useEffect, useState } from "react";
import {
  Modal,
  Spin,
  Statistic,
  Segmented,
  Descriptions,
  Tag,
} from "antd";
import { CaretUpOutlined, CaretDownOutlined } from "@ant-design/icons";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import type { StockHistory, PricePoint } from "@/types/stock";

interface StockChartProps {
  symbol: string | null;
  visible: boolean;
  onClose: () => void;
}

export default function StockChart({ symbol, visible, onClose }: StockChartProps) {
  const [data, setData] = useState<StockHistory | null>(null);
  const [loading, setLoading] = useState(false);
  const [range, setRange] = useState("1d");

  useEffect(() => {
    if (!symbol || !visible) return;

    setLoading(true);
    fetch(`/api/stocks/history?symbol=${symbol}&range=${range}`)
      .then((res) => res.json())
      .then((d) => setData(d))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [symbol, visible, range]);

  const formatTime = (iso: string) => {
    const d = new Date(iso);
    if (range === "1d") {
      return d.toLocaleTimeString("zh-CN", {
        hour: "2-digit",
        minute: "2-digit",
      });
    }
    return d.toLocaleDateString("zh-CN", {
      month: "short",
      day: "numeric",
    });
  };

  const isPositive = (data?.change ?? 0) >= 0;
  const color = isPositive ? "#22c55e" : "#ef4444";
  const changeVal = data?.change ?? 0;
  const changePct = data?.changePercent ?? 0;

  return (
    <Modal
      title={
        data ? (
          <span>
            {data.name}
            <Tag style={{ marginLeft: 8 }}>{data.symbol}</Tag>
          </span>
        ) : (
          "加载中…"
        )
      }
      open={visible}
      onCancel={onClose}
      width={800}
      footer={null}
      destroyOnHidden
    >
      {loading ? (
        <div style={{ textAlign: "center", padding: 80 }}>
          <Spin size="large" />
        </div>
      ) : data ? (
        <div>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              marginBottom: 16,
            }}
          >
            <div>
              <Statistic
                value={data?.currentPrice ?? 0}
                precision={2}
                suffix={isPositive ? <CaretUpOutlined /> : <CaretDownOutlined />}
                styles={{ content: { color } }}
              />
              <span style={{ color, fontSize: 14, marginLeft: 8 }}>
                {isPositive ? "+" : ""}
                {changeVal.toFixed(2)} ({(changePct * 100).toFixed(2)}%)
              </span>
            </div>
            <Segmented
              value={range}
              onChange={(v) => setRange(v as string)}
              options={[
                { label: "1天", value: "1d" },
                { label: "5天", value: "5d" },
                { label: "1月", value: "1mo" },
                { label: "3月", value: "3mo" },
                { label: "1年", value: "1y" },
              ]}
            />
          </div>

          {data.priceData.length > 0 && (
            <div style={{ width: "100%", height: 340 }}>
              <ResponsiveContainer>
                <AreaChart data={data.priceData}>
                  <defs>
                    <linearGradient id="priceGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={color} stopOpacity={0.3} />
                      <stop offset="95%" stopColor={color} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis
                    dataKey="time"
                    tickFormatter={formatTime}
                    stroke="#888"
                    fontSize={12}
                  />
                  <YAxis
                    domain={["auto", "auto"]}
                    stroke="#888"
                    fontSize={12}
                    tickFormatter={(v: number) => v?.toFixed(0) ?? ""}
                  />
                  <Tooltip
                    labelFormatter={(label) => formatTime(label as string)}
                    formatter={(value) => [Number(value)?.toFixed(2) ?? "-", "价格"]}
                  />
                  <Area
                    type="monotone"
                    dataKey="close"
                    stroke={color}
                    fill="url(#priceGradient)"
                    strokeWidth={2}
                    dot={false}
                    activeDot={{ r: 4 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}

          <Descriptions
            size="small"
            column={3}
            style={{ marginTop: 20 }}
            bordered
          >
            <Descriptions.Item label="开盘">
              {data.priceData[0]?.open?.toFixed(2) ?? "-"}
            </Descriptions.Item>
            <Descriptions.Item label="最高">
              {data.priceData.length > 0
                ? Math.max(...data.priceData.map((p) => p.high)).toFixed(2)
                : "-"}
            </Descriptions.Item>
            <Descriptions.Item label="最低">
              {data.priceData.length > 0
                ? Math.min(...data.priceData.map((p) => p.low)).toFixed(2)
                : "-"}
            </Descriptions.Item>
            <Descriptions.Item label="昨收">
              {data.priceData[0]?.open?.toFixed(2) ?? "-"}
            </Descriptions.Item>
            <Descriptions.Item label="成交量">
              {data.priceData.length > 0
                ? data.priceData[data.priceData.length - 1]?.volume?.toLocaleString() ?? "-"
                : "-"}
            </Descriptions.Item>
          </Descriptions>
        </div>
      ) : (
        <div style={{ textAlign: "center", padding: 40, color: "#999" }}>
          暂时无法获取数据
        </div>
      )}
    </Modal>
  );
}
