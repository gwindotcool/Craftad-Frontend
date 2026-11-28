import { useCallback, useEffect, useState } from "react";
import {
    DollarSign,
    RefreshCw,
    ShieldCheck,
    TrendingUp,
    Users,
} from "lucide-react";
import {
    Area,
    AreaChart,
    CartesianGrid,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";

import { useAdminSession } from "./AdminSession";
import { craftad } from "../api";

const INITIAL_STATS = {
    totalUsers: 0,
    activeEscrowsCount: 0,
    totalVolume: 0,
    totalFees: 0,
    chartData: [],
};

function formatNaira(value) {
    const amount = Number(value);

    if (!Number.isFinite(amount)) return "—";

    return `₦${amount.toLocaleString("en-NG", {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
    })}`;
}

function formatNumber(value) {
    const number = Number(value);
    return Number.isFinite(number) ? number.toLocaleString("en-NG") : "—";
}

function compactNaira(value) {
    const amount = Number(value);

    if (!Number.isFinite(amount)) return "₦0";

    if (Math.abs(amount) >= 1_000_000_000) {
        return `₦${(amount / 1_000_000_000).toFixed(1)}b`;
    }

    if (Math.abs(amount) >= 1_000_000) {
        return `₦${(amount / 1_000_000).toFixed(1)}m`;
    }

    if (Math.abs(amount) >= 1_000) {
        return `₦${(amount / 1_000).toFixed(0)}k`;
    }

    return `₦${amount.toLocaleString("en-NG")}`;
}

function MetricCard({ label, value, description, icon: Icon, tone }) {
    const iconTone =
        tone === "green"
            ? "bg-emerald-500/10 text-emerald-700"
            : tone === "dark"
                ? "bg-[#20382D] text-white"
                : "bg-copper/10 text-copper";

    return (
        <article className="group relative overflow-hidden rounded-[1.5rem] border border-line bg-cream p-5 shadow-card transition-all duration-200 hover:-translate-y-1 hover:shadow-raised sm:p-6">
            <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
                        {label}
                    </p>

                    <p className="mt-4 break-words font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
                        {value}
                    </p>

                    <p className="mt-2 text-xs leading-relaxed text-muted">
                        {description}
                    </p>
                </div>

                <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl transition-transform duration-200 group-hover:scale-105 ${iconTone}`}
                >
                    <Icon size={21} strokeWidth={1.8} />
                </div>
            </div>
        </article>
    );
}

function ChartLegend({ color, label }) {
    return (
        <span className="inline-flex items-center gap-2 text-xs font-medium text-muted">
            <span
                className={`h-2.5 w-2.5 rounded-full ${color}`}
                aria-hidden="true"
            />
            {label}
        </span>
    );
}

export function AdminDashboard() {
    const { token } = useAdminSession();

    const [stats, setStats] = useState(INITIAL_STATS);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [lastUpdated, setLastUpdated] = useState(null);

    const fetchDashboardStats = useCallback(async () => {
        if (!token) {
            setLoading(false);
            return;
        }

        setLoading(true);
        setError("");

        try {
            const response = await craftad.adminDashboardStats(token);

            if (!response?.success || !response?.stats) {
                throw new Error(
                    response?.message || "Unable to load dashboard statistics."
                );
            }

            const data = response.stats;

            setStats({
                totalUsers: data.totalUsers ?? 0,
                activeEscrowsCount: data.activeEscrowsCount ?? 0,
                totalVolume: data.totalVolume ?? 0,
                totalFees: data.totalFees ?? 0,
                chartData: Array.isArray(data.chartData)
                    ? data.chartData
                    : [],
            });

            setLastUpdated(new Date());
        } catch (requestError) {
            console.error("Failed to load dashboard stats:", requestError);
            setError(
                requestError?.message ||
                "We couldn't load platform statistics. Please try again."
            );
        } finally {
            setLoading(false);
        }
    }, [token]);

    useEffect(() => {
        fetchDashboardStats();
    }, [fetchDashboardStats]);

    const metricCards = [
        {
            label: "Total users",
            value: loading ? "—" : formatNumber(stats.totalUsers),
            description: "Registered customers and artisans",
            icon: Users,
            tone: "copper",
        },
        {
            label: "Active escrows",
            value: loading ? "—" : formatNumber(stats.activeEscrowsCount),
            description: "Jobs with funds currently held in escrow",
            icon: ShieldCheck,
            tone: "dark",
        },
        {
            label: "Escrow volume",
            value: loading ? "—" : formatNaira(stats.totalVolume),
            description: "Total platform project value",
            icon: TrendingUp,
            tone: "copper",
        },
        {
            label: "Commission revenue",
            value: loading ? "—" : formatNaira(stats.totalFees),
            description: "Platform fees recorded",
            icon: DollarSign,
            tone: "green",
        },
    ];

    return (
        <main className="mx-auto w-full max-w-[1440px] space-y-7 pb-12 sm:space-y-9">
            {/* Dashboard heading */}
            <header className="relative isolate overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#172A22] via-[#20382D] to-[#293D32] p-6 text-white shadow-raised sm:p-8 lg:p-10">
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-20 -top-28 h-80 w-80 rounded-full border border-white/10 bg-white/[0.04] blur-2xl"
                />

                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-28 right-1/3 h-60 w-60 rounded-full bg-copper/15 blur-3xl"
                />

                <div className="relative flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
                    <div className="max-w-2xl">
                        <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/85">
                            <span className="h-1.5 w-1.5 rounded-full bg-[#D6B47A]" />
                            Platform operations
                        </div>

                        <h1 className="mt-4 font-display text-3xl font-semibold tracking-tight sm:text-4xl lg:text-5xl">
                            Dashboard overview
                        </h1>

                        <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/70 sm:text-base">
                            Monitor marketplace growth, escrow activity and
                            platform revenue from one place.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                        {lastUpdated && (
                            <span className="text-xs text-white/60">
                                Updated{" "}
                                {lastUpdated.toLocaleTimeString("en-NG", {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                })}
                            </span>
                        )}

                        <button
                            type="button"
                            onClick={fetchDashboardStats}
                            disabled={loading}
                            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-white/20 bg-white/10 px-5 text-sm font-semibold text-white transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            <RefreshCw
                                size={16}
                                className={loading ? "animate-spin" : ""}
                            />
                            {loading ? "Refreshing…" : "Refresh"}
                        </button>
                    </div>
                </div>
            </header>

            {/* Request error */}
            {error && (
                <div
                    role="alert"
                    className="flex flex-col gap-3 rounded-2xl border border-danger/20 bg-danger-soft px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                    <p className="text-sm text-danger">{error}</p>

                    <button
                        type="button"
                        onClick={fetchDashboardStats}
                        disabled={loading}
                        className="text-left text-sm font-semibold text-danger underline underline-offset-4 disabled:opacity-50"
                    >
                        Try again
                    </button>
                </div>
            )}

            {/* Key metrics */}
            <section aria-label="Platform statistics">
                <div className="mb-4">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-copper">
                        At a glance
                    </p>
                    <h2 className="mt-1 font-display text-xl font-semibold text-ink sm:text-2xl">
                        Platform performance
                    </h2>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    {metricCards.map((metric) => (
                        <MetricCard key={metric.label} {...metric} />
                    ))}
                </div>
            </section>

            {/* Financial chart */}
            <section className="overflow-hidden rounded-[1.75rem] border border-line bg-cream p-5 shadow-card sm:p-7 lg:p-8">
                <div className="flex flex-col gap-4 border-b border-line pb-5 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <p className="text-[10px] font-semibold uppercase tracking-[0.17em] text-copper">
                            Financial activity
                        </p>
                        <h2 className="mt-1 font-display text-xl font-semibold text-ink sm:text-2xl">
                            Platform financial inflows
                        </h2>
                        <p className="mt-1.5 max-w-xl text-xs leading-relaxed text-muted sm:text-sm">
                            Escrow volume and commission revenue across the
                            reporting periods returned by the platform.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                        <ChartLegend color="bg-copper" label="Escrow volume" />
                        <ChartLegend color="bg-emerald-600" label="Commission fees" />
                    </div>
                </div>

                <div className="mt-6 min-h-[280px]">
                    {loading && stats.chartData.length === 0 ? (
                        <div className="h-[280px] animate-pulse rounded-2xl bg-subtle" />
                    ) : stats.chartData.length === 0 ? (
                        <div className="flex min-h-[280px] flex-col items-center justify-center rounded-2xl border border-dashed border-line-strong bg-paper px-6 text-center">
                            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-subtle text-copper">
                                <TrendingUp size={22} />
                            </div>

                            <h3 className="mt-4 font-display text-lg font-semibold text-ink">
                                No financial activity to display yet
                            </h3>

                            <p className="mt-2 max-w-sm text-xs leading-relaxed text-muted">
                                Financial reporting will appear here when
                                platform activity is available.
                            </p>
                        </div>
                    ) : (
                        <div className="h-[300px] w-full sm:h-[350px]">
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart
                                    data={stats.chartData}
                                    margin={{
                                        top: 12,
                                        right: 12,
                                        left: 0,
                                        bottom: 0,
                                    }}
                                >
                                    <defs>
                                        <linearGradient
                                            id="adminVolumeGradient"
                                            x1="0"
                                            y1="0"
                                            x2="0"
                                            y2="1"
                                        >
                                            <stop
                                                offset="5%"
                                                stopColor="#B76B45"
                                                stopOpacity={0.28}
                                            />
                                            <stop
                                                offset="95%"
                                                stopColor="#B76B45"
                                                stopOpacity={0}
                                            />
                                        </linearGradient>

                                        <linearGradient
                                            id="adminFeesGradient"
                                            x1="0"
                                            y1="0"
                                            x2="0"
                                            y2="1"
                                        >
                                            <stop
                                                offset="5%"
                                                stopColor="#059669"
                                                stopOpacity={0.22}
                                            />
                                            <stop
                                                offset="95%"
                                                stopColor="#059669"
                                                stopOpacity={0}
                                            />
                                        </linearGradient>
                                    </defs>

                                    <CartesianGrid
                                        stroke="#E7E0D7"
                                        strokeDasharray="4 5"
                                        vertical={false}
                                    />

                                    <XAxis
                                        dataKey="month"
                                        tick={{ fill: "#827970", fontSize: 11 }}
                                        axisLine={false}
                                        tickLine={false}
                                        dy={10}
                                    />

                                    <YAxis
                                        tickFormatter={compactNaira}
                                        tick={{ fill: "#827970", fontSize: 11 }}
                                        axisLine={false}
                                        tickLine={false}
                                        width={68}
                                    />

                                    <Tooltip
                                        cursor={{ stroke: "#B76B45", strokeDasharray: "4 4" }}
                                        contentStyle={{
                                            backgroundColor: "#211B17",
                                            border: "1px solid rgba(255,255,255,0.1)",
                                            borderRadius: "14px",
                                            color: "#F5EFE7",
                                            padding: "12px 14px",
                                        }}
                                        labelStyle={{
                                            color: "#F5EFE7",
                                            fontWeight: 600,
                                            marginBottom: 6,
                                        }}
                                        formatter={(value, name) => [
                                            formatNaira(value),
                                            name,
                                        ]}
                                    />

                                    <Area
                                        type="monotone"
                                        dataKey="volume"
                                        name="Escrow volume"
                                        stroke="#B76B45"
                                        strokeWidth={2.5}
                                        fill="url(#adminVolumeGradient)"
                                        activeDot={{ r: 5, strokeWidth: 0 }}
                                    />

                                    <Area
                                        type="monotone"
                                        dataKey="fees"
                                        name="Commission fees"
                                        stroke="#059669"
                                        strokeWidth={2.5}
                                        fill="url(#adminFeesGradient)"
                                        activeDot={{ r: 5, strokeWidth: 0 }}
                                    />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>
                    )}
                </div>
            </section>
        </main>
    );
}