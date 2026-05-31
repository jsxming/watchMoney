import iconv from "iconv-lite";

/** 腾讯返回的是 GBK 编码，使用 iconv-lite 解码 */
export async function fetchTencentAsGBK(url: string, timeoutMs = 5000): Promise<string> {
  const res = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0" },
    signal: AbortSignal.timeout(timeoutMs),
  });
  const buffer = Buffer.from(await res.arrayBuffer());
  return iconv.decode(buffer, "gbk");
}
