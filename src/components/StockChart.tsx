"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { Modal, Spin, Segmented, Tag, Button, Space } from "antd";
import {
  CaretUpOutlined,
  CaretDownOutlined,
  ReloadOutlined,
} from "@ant-design/icons";
import {
  createChart,
  CandlestickSeries,
  HistogramSeries,
  LineSeries,
  type IChartApi,
  type Time,
  CrosshairMode,
} from "lightweight-charts";
import type { StockHistory } from "@/types/stock";

interface StockChartProps {
  symbol: string | null;
  visible: boolean;
  onClose: () => void;
}

/** 招商证券风格配色 */
const C = {
  up: "#eb3b3b",
  down: "#27aa5a",
  volumeUp: "rgba(235,59,59,0.25)",
  volumeDown: "rgba(39,170,90,0.25)",
  ma5: "#febe3d",
  ma10: "#3b7bf5",
  ma20: "#ab6bc9",
  ma60: "#999",
  grid: "#e8e8e8",
  text: "#666",
  crosshair: "#888",
};

/** 时间字符串 → lightweight-charts Time */
function toTime(t: string): Time {
  const c = t.replace(/[-:\s]/g, "");
  if (c.length >= 8) {
    return `${c.slice(0, 4)}-${c.slice(4, 6)}-${c.slice(6, 8)}` as Time;
  }
  return /^\d{4}-\d{2}-\d{2}/.test(t) ? (t.slice(0, 10) as Time) : (t as Time);
}

/** 计算简单移动平均线 */
function calcMA(arr: number[], period: number): (number | null)[] {
  const r: (number | null)[] = [];
  for (let i = 0; i < arr.length; i++) {
    if (i < period - 1) {
      r.push(null);
    } else {
      let s = 0;
      for (let j = i - period + 1; j <= i; j++) s += arr[j];
      r.push(Math.round((s / period) * 100) / 100);
    }
  }
  return r;
}

/** 数据项展示组件（招商证券底部网格风格） */
function DataItem({
  label,
  value,
  color,
}: {
  label: string;
  value?: string;
  color?: string;
}) {
  return (
    <div
      style={{
        padding: "4px 8px",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
      }}
    >
      <span style={{ color: "#999", marginBottom: 2, fontSize: 11 }}>
        {label}
      </span>
      <span
        style={{
          color: color ?? "#333",
          fontWeight: 600,
          fontVariantNumeric: "tabular-nums",
          fontSize: 13,
        }}
      >
        {value ?? "-"}
      </span>
    </div>
  );
}

export default function StockChart({
  symbol,
  visible,
  onClose,
}: StockChartProps) {
  const [data, setData] = useState<StockHistory | null>(null);
  const [loading, setLoading] = useState(false);
  const [range, setRange] = useState("daily");
  const [error, setError] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);

  const fetchData = useCallback(async () => {
    if (!symbol) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/stocks/history?symbol=${symbol}&range=${range}`
      );
      const d = await res.json();
      if (d?.error) {
        setError(d.error);
        setData(null);
      } else if (d?.priceData?.length) {
        setData(d);
      } else {
        setError("暂无数据");
        setData(null);
      }
    } catch {
      setError("数据加载失败");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [symbol, range]);

  useEffect(() => {
    if (symbol && visible) fetchData();
  }, [symbol, visible, fetchData]);

  // ---------- 渲染K线图 ----------
  useEffect(() => {
    if (!visible || !data || !containerRef.current) return;

    // 销毁旧图表
    if (chartRef.current) {
      chartRef.current.remove();
      chartRef.current = null;
    }

    const container = containerRef.current;
    const { priceData } = data;
    const closes = priceData.map((p) => p.close);

    // 计算均线
    const ma5 = calcMA(closes, 5);
    const ma10 = calcMA(closes, 10);
    const ma20 = calcMA(closes, 20);
    const ma60 = calcMA(closes, 60);

    // ---- 创建图表 ----
    const chart = createChart(container, {
      width: container.clientWidth,
      height: container.clientHeight,
      layout: {
        background: { color: "#fff" },
        textColor: C.text,
        fontSize: 11,
        fontFamily:
          '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      },
      grid: {
        vertLines: { color: C.grid, style: 1 },
        horzLines: { color: C.grid, style: 1 },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: {
          color: C.crosshair,
          width: 1,
          style: 2,
          labelBackgroundColor: C.crosshair,
        },
        horzLine: {
          color: C.crosshair,
          width: 1,
          style: 2,
          labelBackgroundColor: C.crosshair,
        },
      },
      rightPriceScale: {
        borderColor: C.grid,
        scaleMargins: { top: 0.05, bottom: 0.25 },
      },
      timeScale: {
        borderColor: C.grid,
        timeVisible: range === "intraday",
        secondsVisible: false,
        fixLeftEdge: true,
        fixRightEdge: true,
      },
      handleScroll: { vertTouchDrag: false },
    });
    chartRef.current = chart;

    // ---- K线 ----
    const cs = chart.addSeries(CandlestickSeries, {
      upColor: C.up,
      downColor: C.down,
      borderUpColor: C.up,
      borderDownColor: C.down,
      wickUpColor: C.up,
      wickDownColor: C.down,
    });
    cs.setData(
      priceData.map((p) => ({
        time: toTime(p.time),
        open: p.open,
        high: p.high,
        low: p.low,
        close: p.close,
      }))
    );

    // ---- 成交量 ----
    const volumeSeries = chart.addSeries(HistogramSeries, {
      priceFormat: { type: "volume" },
      priceScaleId: "volume",
    });
    volumeSeries.setData(
      priceData.map((p) => ({
        time: toTime(p.time),
        value: p.volume,
        color: p.close >= p.open ? C.volumeUp : C.volumeDown,
      }))
    );
    chart
      .priceScale("volume")
      .applyOptions({ scaleMargins: { top: 0.78, bottom: 0 } });

    // ---- 均线 ----
    const addMA = (arr: (number | null)[], color: string) => {
      const d = arr
        .map((v, i) =>
          v != null
            ? { time: toTime(priceData[i]!.time), value: v }
            : null
        )
        .filter(Boolean) as { time: Time; value: number }[];
      if (d.length > 0) {
        const line = chart.addSeries(LineSeries, {
          color,
          lineWidth: 1,
          lastValueVisible: false,
          priceLineVisible: false,
        });
        line.setData(d);
      }
    };
    addMA(ma5, C.ma5);
    addMA(ma10, C.ma10);
    addMA(ma20, C.ma20);
    addMA(ma60, C.ma60);

    // 自适应显示范围
    chart.timeScale().fitContent();

    // ResizeObserver
    const ro = new ResizeObserver(() => {
      if (chartRef.current && container) {
        chartRef.current.applyOptions({
          width: container.clientWidth,
          height: container.clientHeight,
        });
      }
    });
    ro.observe(container);

    return () => {
      ro.disconnect();
      if (chartRef.current) {
        chartRef.current.remove();
        chartRef.current = null;
      }
    };
  }, [data, visible, range]);

  const cv = data?.change;
  const cp = data?.changePercent;
  const safeCv = cv ?? 0;
  const safeCp = cp ?? 0;
  const isPositive = safeCv >= 0;
  const color = isPositive ? C.up : C.down;

  const maLegends = [
    { label: "MA5", color: C.ma5 },
    { label: "MA10", color: C.ma10 },
    { label: "MA20", color: C.ma20 },
    { label: "MA60", color: C.ma60 },
  ];

  return (
    <Modal
      title={
        <Space style={{ fontSize: 16 }}>
          {data ? (
            <>
              <span style={{ fontWeight: 600 }}>{data.name}</span>
              <Tag>{data.symbol}</Tag>
              <Tag color={isPositive ? "red" : "green"}>
                {isPositive ? <CaretUpOutlined /> : <CaretDownOutlined />}
                <span style={{ marginLeft: 4 }}>
                  {isPositive ? "+" : ""}
                  {(safeCv).toFixed(2)} ({(safeCp * 100).toFixed(2)}%)
                </span>
              </Tag>
            </>
          ) : (
            "加载中…"
          )}
        </Space>
      }
      open={visible}
      onCancel={onClose}
      width={960}
      footer={null}
      destroyOnHidden
      styles={{ body: { padding: 0 } }}
    >
      {loading ? (
        <div style={{ textAlign: "center", padding: 120 }}>
          <Spin size="large" />
          <div style={{ marginTop: 16, color: "#999" }}>加载K线数据中…</div>
        </div>
      ) : error ? (
        <div style={{ textAlign: "center", padding: 120, color: "#999" }}>
          {error}
        </div>
      ) : data ? (
        <div>
          {/* ---- 头部：价格 + 均线图例 + 周期切换 ---- */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              padding: "12px 20px 0",
            }}
          >
            <div>
              <span
                style={{
                  fontSize: 28,
                  fontWeight: 700,
                  color,
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {data.currentPrice?.toFixed(2) ?? "-"}
              </span>
              <span
                style={{
                  color,
                  fontSize: 14,
                  marginLeft: 12,
                  fontWeight: 500,
                }}
              >
                {isPositive ? "+" : ""}
                {safeCv.toFixed(2)}
              </span>
              <span style={{ color, fontSize: 14, marginLeft: 4 }}>
                {isPositive ? "+" : ""}
                {(safeCp * 100).toFixed(2)}%
              </span>
            </div>

            <Space>
              {/* 均线图例 */}
              <Space size={14}>
                {maLegends.map((m) => (
                  <span key={m.label} style={{ fontSize: 12, color: "#888" }}>
                    <span
                      style={{
                        display: "inline-block",
                        width: 16,
                        height: 3,
                        background: m.color,
                        marginRight: 4,
                        verticalAlign: "middle",
                      }}
                    />
                    {m.label}
                  </span>
                ))}
              </Space>
              <Segmented
                value={range}
                onChange={(v) => setRange(v as string)}
                size="small"
                options={[
                  { label: "分时", value: "intraday" },
                  { label: "日K", value: "daily" },
                  { label: "周K", value: "weekly" },
                  { label: "月K", value: "monthly" },
                ]}
              />
              <Button
                size="small"
                icon={<ReloadOutlined />}
                onClick={fetchData}
              />
            </Space>
          </div>

          {/* ---- K线图表 ---- */}
          <div style={{ width: "100%", height: 440, padding: "4px 0 0" }}>
            <div
              ref={containerRef}
              style={{ width: "100%", height: "100%" }}
            />
          </div>

          {/* ---- 底部指标面板（招商证券风格网格） ---- */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(6, 1fr)",
              gap: 0,
              borderTop: "1px solid #f0f0f0",
              background: "#fafafa",
              padding: "8px 16px",
            }}
          >
            <DataItem label="开盘" value={data.open?.toFixed(2)} color={color} />
            <DataItem
              label="最高"
              value={data.high?.toFixed(2)}
              color={C.up}
            />
            <DataItem
              label="最低"
              value={data.low?.toFixed(2)}
              color={C.down}
            />
            <DataItem
              label="昨收"
              value={
                data.previousClose != null
                  ? Number(data.previousClose).toFixed(2)
                  : data.priceData[0]?.close?.toFixed(2)
              }
            />
            <DataItem
              label="振幅"
              value={
                data.amplitude != null ? `${data.amplitude.toFixed(2)}%` : "-"
              }
            />
            <DataItem
              label="换手率"
              value={
                data.turnoverRate != null
                  ? `${data.turnoverRate.toFixed(2)}%`
                  : "-"
              }
            />
          </div>
        </div>
      ) : (
        <div style={{ textAlign: "center", padding: 120, color: "#999" }}>
          暂无数据
        </div>
      )}
    </Modal>
  );
}
