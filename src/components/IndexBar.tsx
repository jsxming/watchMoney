"use client";

import { useEffect, useState, useRef } from "react";
import { Spin, Tag } from "antd";
import { CaretUpOutlined, CaretDownOutlined, MinusOutlined } from "@ant-design/icons";
import type { IndexQuote, } from "@/lib/indices";
import { MAJOR_INDICES } from "@/lib/indices";
import cStyles from "./IndexBar.module.less";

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
            <div className={cStyles.indexLoading}>
                <Spin size="small" />
            </div>
        );
    }

    return (
        <div className={cStyles.indexBar}>
            {indices.map((idx) => {
                const isUp = (idx.changePercent ?? 0) >= 0;
                const color = isUp ? "#eb3b3b" : "#27aa5a";
                const icon = isUp ? <CaretUpOutlined /> : idx.changePercent < 0 ? <CaretDownOutlined /> : <MinusOutlined />;
                return (
                    <div key={idx.symbol} className={cStyles.indexItem}>
                        <span className={cStyles.indexName}>{idx.name}</span>
                        <span className={cStyles.indexPrice} style={{ color }}>{idx.price?.toFixed(2)}</span>
                        <Tag
                            color={isUp ? "red" : "green"}
                            className={cStyles.indexTag}
                        >
                            {icon}
                            <span className={cStyles.indexChange}>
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