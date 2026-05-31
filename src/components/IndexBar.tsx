"use client";

import { useEffect, useState, useRef } from "react";
import { Spin, Tag } from "antd";
import { CaretUpOutlined, CaretDownOutlined, MinusOutlined } from "@ant-design/icons";
import type { IndexQuote, } from "@/lib/indices";
import { MAJOR_INDICES } from "@/lib/indices";

export default function IndexBar() {
  const [indices, setIndices] = useState<IndexQuote[]>([]);
  const [loading, setLoading] = useState(true);
  const fetchedRef = useRef(false);

  useEffect(() => {
    if (fetchedRef.current) return;
    fetchedRef.current = true;
    fetch("/api/stocks/indices")
            .then((r) => r.json())
            .then((d) => {
                if (d.results) setIndices(d.results);
            })
            .catch(() => { })
            .finally(() => setLoading(false));
    }, []);

    if (loading) {
        return (
            <div style={{ padding: "8px 16px", background: "#fff", borderBottom: "1px solid #f0f0f0" }}>
                <Spin size="small" />
            </div>
        );
    }

    return (
        <div
            style={{
                display: "flex",
                alignItems: "center",
                gap: 20,
                padding: "8px 20px",
                background: "#fff",
                borderBottom: "1px solid #f0f0f0",
                flexWrap: "wrap",
            }}
        >
            {indices.map((idx) => {
                const isUp = (idx.changePercent ?? 0) >= 0;
                const color = isUp ? "#eb3b3b" : "#27aa5a";
                const icon = isUp ? <CaretUpOutlined /> : idx.changePercent < 0 ? <CaretDownOutlined /> : <MinusOutlined />;
                return (
                    <div key={idx.symbol} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13 }}>
                        <span style={{ fontWeight: 500, color: "#333", whiteSpace: "nowrap" }}>{idx.name}</span>
                        <span style={{ fontWeight: 600, fontVariantNumeric: "tabular-nums", color }}>{idx.price?.toFixed(2)}</span>
                        <Tag
                            color={isUp ? "red" : "green"}
                            style={{ margin: 0, fontSize: 12, lineHeight: "18px", padding: "0 6px" }}
                        >
                            {icon}
                            <span style={{ marginLeft: 2 }}>
                                {idx.changePercent != null
                                    ? `${idx.changePercent >= 0 ? "+" : ""}${(idx.changePercent * 100).toFixed(2)}%`
                                    : "—"}
                            </span>
                        </Tag>
                    </div>
                );
            })}
        </div>
    );
}
