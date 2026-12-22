import { getLang } from "@/i18n";

function locale() {
  return getLang() === "cn" ? "zh-CN" : "en-US";
}

export function formatNumber(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(n)) return "0";
  return new Intl.NumberFormat(locale()).format(n);
}

export function formatCompact(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(n)) return "0";
  const abs = Math.abs(n);
  if (getLang() === "cn") {
    if (abs >= 1_0000_0000) return (n / 1_0000_0000).toFixed(2).replace(/\.00$/, "") + "亿";
    if (abs >= 10_000) return (n / 10_000).toFixed(1).replace(/\.0$/, "") + "万";
    return new Intl.NumberFormat("zh-CN").format(n);
  }
  if (abs >= 1_000_000_000) return (n / 1_000_000_000).toFixed(2).replace(/\.00$/, "") + "B";
  if (abs >= 1_000_000) return (n / 1_000_000).toFixed(1).replace(/\.0$/, "") + "M";
  if (abs >= 1_000) return (n / 1_000).toFixed(1).replace(/\.0$/, "") + "K";
  return new Intl.NumberFormat("en-US").format(n);
}

export function formatTokens(n: number | null | undefined): string {
  if (!n) return "0";
  return formatCompact(n);
}

export function splitCompact(n: number | null | undefined): { num: string; unit?: string } {
  if (!n) return { num: "0" };
  const abs = Math.abs(n);
  if (getLang() === "cn") {
    if (abs >= 1_0000_0000) return { num: (n / 1_0000_0000).toFixed(2).replace(/\.00$/, ""), unit: "亿" };
    if (abs >= 10_000) return { num: (n / 10_000).toFixed(1).replace(/\.0$/, ""), unit: "万" };
    return { num: new Intl.NumberFormat("zh-CN").format(n) };
  }
  if (abs >= 1_000_000_000) return { num: (n / 1_000_000_000).toFixed(2).replace(/\.00$/, ""), unit: "B" };
  if (abs >= 1_000_000) return { num: (n / 1_000_000).toFixed(1).replace(/\.0$/, ""), unit: "M" };
  if (abs >= 1_000) return { num: (n / 1_000).toFixed(1).replace(/\.0$/, ""), unit: "K" };
  return { num: new Intl.NumberFormat("en-US").format(n) };
}

/** Fill a daily series so the chart always spans the full requested window. */
export function fillDailySeries<T extends { date: string }>(series: T[] | undefined | null, days: number, empty: () => T): T[] {
  const list = Array.isArray(series) ? series : [];
  if (!list.length) return [];
  const last = list[list.length - 1]?.date;
  if (!last) return list;
  const byDate = new Map(list.map((r) => [r.date, r]));
  const end = new Date(`${last}T00:00:00Z`);
  if (Number.isNaN(end.getTime())) return list;
  const out: T[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(end.getTime() - i * 86400000);
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
    out.push(byDate.get(key) ?? ({ ...empty(), date: key } as T));
  }
  return out;
}

export function formatUSD(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(n)) return "$0.00";
  if (n > 0 && n < 0.01) return "$" + n.toFixed(4);
  if (n >= 1000) return "$" + n.toLocaleString("en-US", { maximumFractionDigits: 0 });
  return "$" + n.toFixed(2);
}

export function formatBytes(bytes: number | null | undefined): string {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let value = bytes;
  let i = 0;
  while (value >= 1024 && i < units.length - 1) {
    value /= 1024;
    i++;
  }
  return `${value.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

export function formatPercent(v: number | null | undefined, digits = 1): string {
  if (v === null || v === undefined || Number.isNaN(v)) return "-";
  return (v * 100).toFixed(digits) + "%";
}

export function formatDuration(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || seconds < 0) return "-";
  if (getLang() === "cn") {
    if (seconds < 60) return `${Math.round(seconds)} 秒`;
    if (seconds < 3600) return `${Math.floor(seconds / 60)} 分 ${Math.round(seconds % 60)} 秒`;
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    return `${h} 小时 ${m} 分`;
  }
  if (seconds < 60) return `${Math.round(seconds)}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ${Math.round(seconds % 60)}s`;
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return `${h}h ${m}m`;
}

function toDate(v: string | null | undefined): Date | null {
  if (!v) return null;
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return null;
  return d;
}

export function formatDate(v: string | null | undefined): string {
  const d = toDate(v);
  if (!d) return "-";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function formatDateTime(v: string | null | undefined): string {
  const d = toDate(v);
  if (!d) return "-";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${y}-${m}-${day} ${hh}:${mm}`;
}

export function relativeTime(v: string | null | undefined): string {
  const d = toDate(v);
  if (!d) return "-";
  const diff = Date.now() - d.getTime();
  if (getLang() === "cn") {
    if (diff < 60_000) return "刚刚";
    if (diff < 3600_000) return `${Math.floor(diff / 60_000)} 分钟前`;
    if (diff < 86400_000) return `${Math.floor(diff / 3600_000)} 小时前`;
    if (diff < 30 * 86400_000) return `${Math.floor(diff / 86400_000)} 天前`;
    return formatDate(v);
  }
  if (diff < 60_000) return "just now";
  if (diff < 3600_000) return `${Math.floor(diff / 60_000)} min ago`;
  if (diff < 86400_000) return `${Math.floor(diff / 3600_000)} hr ago`;
  if (diff < 30 * 86400_000) return `${Math.floor(diff / 86400_000)} day${Math.floor(diff / 86400_000) === 1 ? "" : "s"} ago`;
  return formatDate(v);
}

export function shortId(id: string | null | undefined): string {
  if (!id) return "-";
  return id.slice(0, 8);
}
