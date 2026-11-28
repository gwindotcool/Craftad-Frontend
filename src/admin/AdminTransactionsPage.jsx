
import { useEffect, useState } from "react";
import {
    RefreshCw,
    Search,
    Filter,
    AlertTriangle,
    ChevronLeft,
    ChevronRight,
} from "lucide-react";
import { useAdminSession } from "./AdminSession";

const API_BASE = "https://craftad-lite-2.onrender.com";
const PAGE_SIZE = 20;

const TRANSACTION_TYPES = [
    "wallet_fund",
    "withdrawal",
    "job_payment_escrow",
    "job_payment_release",
    "platform_fee",
    "escrow_refund",
    "escrow_funded",
    "withdrawal_refund",
];

const STATUSES = ["pending", "successful", "failed", "requires_review"];

function formatDate(date) {
    if (!date || Number.isNaN(new Date(date).getTime())) {
        return "Date unavailable";
    }

    return new Date(date).toLocaleString("en-NG", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
}

function formatAmount(amount) {
    return `₦${Number(amount || 0).toLocaleString("en-NG", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;
}

function StatusBadge({ status }) {
    const styles = {
        pending: "bg-amber-500/10 text-amber-700",
        successful: "bg-emerald-500/10 text-emerald-700",
        failed: "bg-rose-500/10 text-rose-700",
        requires_review: "bg-orange-500/10 text-orange-800",
    };

    return (
        <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
            styles[status] || "bg-paper text-muted"
        }`}>
            {(status || "unknown").replaceAll("_", " ")}
        </span>
    );
}

export function AdminTransactionsPage() {
    const { token } = useAdminSession();

    const [transactions, setTransactions] = useState([]);
    const [pagination, setPagination] = useState({
        page: 1,
        limit: PAGE_SIZE,
        total: 0,
        totalPages: 0,
    });
    const [searchTerm, setSearchTerm] = useState("");
    const [typeFilter, setTypeFilter] = useState("all");
    const [statusFilter, setStatusFilter] = useState("all");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [refreshKey, setRefreshKey] = useState(0);

    useEffect(() => {
        if (!token) return undefined;

        let cancelled = false;

        const timeoutId = setTimeout(async () => {
            setLoading(true);
            setError("");

            try {
                const params = new URLSearchParams({
                    page: String(pagination.page),
                    limit: String(PAGE_SIZE),
                });

                if (typeFilter !== "all") params.set("type", typeFilter);
                if (statusFilter !== "all") params.set("status", statusFilter);
                if (searchTerm.trim()) params.set("search", searchTerm.trim());

                const response = await fetch(
                    `${API_BASE}/api/admin/transactions?${params.toString()}`,
                    {
                        headers: {
                            Authorization: `Bearer ${token}`,
                        },
                    }
                );

                const data = await response.json();

                if (!response.ok || !data.success) {
                    throw new Error(data.message || "Failed to load transactions.");
                }

                if (!cancelled) {
                    setTransactions(data.transactions || []);
                    setPagination(data.pagination || {
                        page: 1,
                        limit: PAGE_SIZE,
                        total: data.count || 0,
                        totalPages: 1,
                    });
                }
            } catch (err) {
                if (!cancelled) {
                    setError(
                        err instanceof Error
                            ? err.message
                            : "Could not load transactions."
                    );
                }
            } finally {
                if (!cancelled) setLoading(false);
            }
        }, 300);

        return () => {
            cancelled = true;
            clearTimeout(timeoutId);
        };
    }, [
        token,
        pagination.page,
        typeFilter,
        statusFilter,
        searchTerm,
        refreshKey,
    ]);

    function updateFilter(setter, value) {
        setter(value);
        setPagination((current) => ({ ...current, page: 1 }));
    }

    const pageVolume = transactions.reduce(
        (total, transaction) => total + Number(transaction.amount || 0),
        0
    );

    return (
        <div className="space-y-7 pb-12">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-copper">
                        Administration
                    </p>
                    <h1 className="mt-1 font-display text-3xl tracking-tight text-ink">
                        Marketplace Transactions
                    </h1>
                    <p className="mt-1 text-sm text-muted">
                        Review wallet activity and marketplace financial records.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={() => setRefreshKey((value) => value + 1)}
                    disabled={loading}
                    className="inline-flex items-center justify-center gap-2 self-start rounded-full border border-line bg-cream px-5 py-2.5 text-sm font-medium text-ink shadow-sm transition hover:border-copper disabled:opacity-50"
                >
                    <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
                    Refresh ledger
                </button>
            </div>

            {error && (
                <div className="flex items-center gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-5 py-4 text-sm text-rose-800">
                    <AlertTriangle size={18} className="shrink-0" />
                    <span>{error}</span>
                </div>
            )}

            <section className="space-y-4 rounded-3xl border border-line bg-cream p-5 shadow-sm">
                <div className="relative max-w-xl">
                    <Search
                        size={18}
                        className="absolute left-4 top-1/2 -translate-y-1/2 text-muted"
                    />
                    <input
                        type="search"
                        value={searchTerm}
                        onChange={(event) =>
                            updateFilter(setSearchTerm, event.target.value)
                        }
                        placeholder="Search reference, description, name or email..."
                        className="w-full rounded-full border border-line bg-paper py-3 pl-11 pr-4 text-sm text-ink outline-none focus:border-copper"
                    />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                    <label className="space-y-2">
                        <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
                            <Filter size={14} /> Transaction type
                        </span>
                        <select
                            value={typeFilter}
                            onChange={(event) =>
                                updateFilter(setTypeFilter, event.target.value)
                            }
                            className="w-full rounded-xl border border-line bg-paper px-4 py-3 text-sm text-ink outline-none focus:border-copper"
                        >
                            <option value="all">All transaction types</option>
                            {TRANSACTION_TYPES.map((type) => (
                                <option key={type} value={type}>
                                    {type.replaceAll("_", " ")}
                                </option>
                            ))}
                        </select>
                    </label>

                    <label className="space-y-2">
                        <span className="text-xs font-semibold uppercase tracking-wider text-muted">
                            Transaction status
                        </span>
                        <select
                            value={statusFilter}
                            onChange={(event) =>
                                updateFilter(setStatusFilter, event.target.value)
                            }
                            className="w-full rounded-xl border border-line bg-paper px-4 py-3 text-sm text-ink outline-none focus:border-copper"
                        >
                            <option value="all">All statuses</option>
                            {STATUSES.map((status) => (
                                <option key={status} value={status}>
                                    {status.replaceAll("_", " ")}
                                </option>
                            ))}
                        </select>
                    </label>
                </div>
            </section>

            <section className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-line bg-cream p-5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                        Matching transactions
                    </p>
                    <p className="mt-2 font-display text-2xl font-bold text-ink">
                        {pagination.total.toLocaleString()}
                    </p>
                </div>
                <div className="rounded-2xl border border-line bg-cream p-5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                        Sum of displayed transaction amounts
                    </p>
                    <p className="mt-2 font-display text-2xl font-bold text-ink">
                        {formatAmount(pageVolume)}
                    </p>
                </div>
            </section>

            <section className="overflow-hidden rounded-[2rem] border border-line bg-cream shadow-sm">
                <div className="flex items-center justify-between border-b border-line px-5 py-4">
                    <h2 className="font-semibold text-ink">Transaction records</h2>
                    <span className="text-xs text-muted">
                        Page {pagination.page} of {Math.max(pagination.totalPages, 1)}
                    </span>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full min-w-[850px] border-collapse text-left">
                        <thead>
                        <tr className="border-b border-line bg-paper/50 text-xs font-semibold uppercase tracking-wider text-muted">
                            <th className="px-5 py-4">Reference</th>
                            <th className="px-5 py-4">User</th>
                            <th className="px-5 py-4">Type</th>
                            <th className="px-5 py-4">Status</th>
                            <th className="px-5 py-4">Amount</th>
                            <th className="px-5 py-4 text-right">Date</th>
                        </tr>
                        </thead>
                        <tbody className="divide-y divide-line text-sm">
                        {loading && transactions.length === 0 ? (
                            <tr>
                                <td colSpan="6" className="px-5 py-14 text-center text-muted">
                                    Loading transaction records...
                                </td>
                            </tr>
                        ) : transactions.length === 0 ? (
                            <tr>
                                <td colSpan="6" className="px-5 py-14 text-center text-muted">
                                    {error ? "Transactions could not be loaded." : "No matching transactions found."}
                                </td>
                            </tr>
                        ) : (
                            transactions.map((transaction) => (
                                <tr key={transaction._id} className="transition-colors hover:bg-paper/40">
                                    <td className="max-w-xs px-5 py-4">
                                        <p className="break-all font-mono text-xs font-semibold text-ink">
                                            {transaction.reference}
                                        </p>
                                        <p className="mt-1 text-xs text-muted">
                                            {transaction.description || "Marketplace transaction"}
                                        </p>
                                    </td>
                                    <td className="px-5 py-4">
                                        <p className="font-medium text-ink">
                                            {transaction.user?.fullName || "Unknown user"}
                                        </p>
                                        <p className="mt-1 text-xs text-muted">
                                            {transaction.user?.email || "No email"}
                                        </p>
                                        <p className="mt-1 text-xs capitalize text-muted">
                                            {transaction.user?.role || "Unknown role"}
                                        </p>
                                    </td>
                                    <td className="px-5 py-4">
                                            <span className="rounded-lg bg-paper px-2.5 py-1.5 text-xs font-medium text-ink">
                                                {transaction.type.replaceAll("_", " ")}
                                            </span>
                                    </td>
                                    <td className="px-5 py-4">
                                        <StatusBadge status={transaction.status} />
                                    </td>
                                    <td className="whitespace-nowrap px-5 py-4 font-semibold text-ink">
                                        {formatAmount(transaction.amount)}
                                    </td>
                                    <td className="whitespace-nowrap px-5 py-4 text-right text-xs text-muted">
                                        {formatDate(transaction.createdAt)}
                                    </td>
                                </tr>
                            ))
                        )}
                        </tbody>
                    </table>
                </div>

                <div className="flex flex-col gap-3 border-t border-line px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-xs text-muted">
                        Showing {transactions.length} of {pagination.total} matching records
                    </p>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            disabled={loading || pagination.page <= 1}
                            onClick={() =>
                                setPagination((current) => ({
                                    ...current,
                                    page: current.page - 1,
                                }))
                            }
                            className="inline-flex items-center gap-1 rounded-full border border-line px-4 py-2 text-sm text-ink hover:bg-paper disabled:cursor-not-allowed disabled:opacity-40"
                        >
                            <ChevronLeft size={16} /> Previous
                        </button>
                        <button
                            type="button"
                            disabled={
                                loading ||
                                pagination.page >= pagination.totalPages ||
                                pagination.totalPages === 0
                            }
                            onClick={() =>
                                setPagination((current) => ({
                                    ...current,
                                    page: current.page + 1,
                                }))
                            }
                            className="inline-flex items-center gap-1 rounded-full border border-line px-4 py-2 text-sm text-ink hover:bg-paper disabled:cursor-not-allowed disabled:opacity-40"
                        >
                            Next <ChevronRight size={16} />
                        </button>
                    </div>
                </div>
            </section>
        </div>
    );
}
