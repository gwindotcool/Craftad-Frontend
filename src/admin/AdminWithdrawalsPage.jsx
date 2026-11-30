
import { useEffect, useState } from "react";
import {
    RefreshCw,
    Search,
    AlertTriangle,
    ChevronLeft,
    ChevronRight,
    Clock3,
    CheckCircle2,
    XCircle,
    AlertCircle,
} from "lucide-react";
import { useAdminSession } from "./AdminSession";

const API_BASE = "https://craftad-lite-2.onrender.com";
const PAGE_SIZE = 15;

const STATUS_FILTERS = [
    { value: "all", label: "All withdrawals" },
    { value: "pending", label: "Pending" },
    { value: "requires_review", label: "Requires review" },
    { value: "successful", label: "Successful" },
    { value: "failed", label: "Failed" },
];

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
function getAdminRole(token) {
    try {
        const payload = token.split(".")[1]
            .replace(/-/g, "+")
            .replace(/_/g, "/");

        const paddedPayload =
            payload + "=".repeat((4 - (payload.length % 4)) % 4);

        return JSON.parse(atob(paddedPayload)).role;
    } catch {
        return null;
    }
}

function WithdrawalStatus({ status }) {
    const config = {
        pending: {
            icon: Clock3,
            style: "bg-amber-500/10 text-amber-700",
            label: "Pending",
        },
        requires_review: {
            icon: AlertCircle,
            style: "bg-orange-500/10 text-orange-800",
            label: "Requires review",
        },
        successful: {
            icon: CheckCircle2,
            style: "bg-emerald-500/10 text-emerald-700",
            label: "Successful",
        },
        failed: {
            icon: XCircle,
            style: "bg-rose-500/10 text-rose-700",
            label: "Failed",
        },
    };

    const item = config[status] || {
        icon: AlertCircle,
        style: "bg-paper text-muted",
        label: status || "Unknown",
    };

    const Icon = item.icon;

    return (
        <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${item.style}`}>
            <Icon size={13} />
            {item.label}
        </span>
    );
}

function TransferStatus({ status }) {
    if (!status) {
        return <span className="text-xs text-muted">Not available</span>;
    }

    return (
        <span className="rounded-lg bg-paper px-2.5 py-1.5 text-xs font-medium capitalize text-ink">
            {status.replaceAll("_", " ")}
        </span>
    );
}

export function AdminWithdrawalsPage() {
    const { token } = useAdminSession();
    const isSuperAdmin = getAdminRole(token) === "super_admin";

    const [reconcilingReference, setReconcilingReference] = useState("");
    const [actionNotice, setActionNotice] = useState({
        type: "",
        text: "",
    });

    const [withdrawals, setWithdrawals] = useState([]);
    const [pagination, setPagination] = useState({
        page: 1,
        limit: PAGE_SIZE,
        total: 0,
        totalPages: 0,
    });
    const [statusFilter, setStatusFilter] = useState("all");
    const [searchTerm, setSearchTerm] = useState("");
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

                if (statusFilter !== "all") {
                    params.set("status", statusFilter);
                }

                if (searchTerm.trim()) {
                    params.set("search", searchTerm.trim());
                }

                const response = await fetch(
                    `${API_BASE}/api/admin/transactions/withdrawals?${params.toString()}`,
                    {
                        headers: {
                            Authorization: `Bearer ${token}`,
                        },
                    }
                );

                const data = await response.json();

                if (!response.ok || !data.success) {
                    throw new Error(data.message || "Failed to load withdrawals.");
                }

                if (!cancelled) {
                    setWithdrawals(data.withdrawals || []);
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
                            : "Could not load withdrawals."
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
        statusFilter,
        searchTerm,
        refreshKey,
    ]);

    function updateFilter(setter, value) {
        setter(value);
        setPagination((current) => ({ ...current, page: 1 }));
    }
    async function handleReconcile(withdrawal) {
        if (
            !isSuperAdmin ||
            reconcilingReference ||
            !["pending", "requires_review"].includes(withdrawal.status)
        ) {
            return;
        }

        const confirmed = window.confirm(
            `Verify withdrawal ${withdrawal.reference} with Paystack?\n\n` +
            "If Paystack confirms that the transfer failed or was reversed, " +
            "Craftad will return the reserved funds to the user's wallet. " +
            "A pending or mismatched transfer will remain under review."
        );

        if (!confirmed) return;

        setReconcilingReference(withdrawal.reference);
        setActionNotice({ type: "", text: "" });

        try {
            const response = await fetch(
                `${API_BASE}/api/admin/transactions/withdrawals/${encodeURIComponent(
                    withdrawal.reference
                )}/reconcile`,
                {
                    method: "POST",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                    },
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(
                    data.message || "Withdrawal reconciliation failed."
                );
            }

            setActionNotice({
                type:
                    data.reconciled || data.alreadyResolved
                        ? "success"
                        : "warning",
                text: data.message,
            });

            setRefreshKey((value) => value + 1);
        } catch (error) {
            setActionNotice({
                type: "error",
                text:
                    error.message ||
                    "Unable to reconcile this withdrawal. Please try again.",
            });
        } finally {
            setReconcilingReference("");
        }
    }

    const reviewCount = withdrawals.filter(
        (withdrawal) => withdrawal.status === "requires_review"
    ).length;

    const pendingCount = withdrawals.filter(
        (withdrawal) => withdrawal.status === "pending"
    ).length;

    const currentPageVolume = withdrawals.reduce(
        (total, withdrawal) => total + Number(withdrawal.amount || 0),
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
                        Withdrawals
                    </h1>
                    <p className="mt-1 max-w-2xl text-sm text-muted">
                        Monitor artisan and customer withdrawal requests, Paystack transfer
                        updates, and transactions requiring investigation.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={() => setRefreshKey((value) => value + 1)}
                    disabled={loading}
                    className="inline-flex items-center justify-center gap-2 self-start rounded-full border border-line bg-cream px-5 py-2.5 text-sm font-medium text-ink shadow-sm transition hover:border-copper disabled:opacity-50"
                >
                    <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
                    Refresh withdrawals
                </button>
            </div>

            {error && (
                <div className="flex items-center gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-5 py-4 text-sm text-rose-800">
                    <AlertTriangle size={18} className="shrink-0" />
                    <span>{error}</span>
                </div>
            )}
            {actionNotice.text && (
                <div
                    role="status"
                    aria-live="polite"
                    className={`rounded-2xl border px-5 py-4 text-sm font-medium ${
                        actionNotice.type === "success"
                            ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-800"
                            : actionNotice.type === "error"
                                ? "border-rose-500/20 bg-rose-500/10 text-rose-800"
                                : "border-amber-500/20 bg-amber-500/10 text-amber-800"
                    }`}
                >
                    {actionNotice.text}
                </div>
            )}

            <section className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-2xl border border-line bg-cream p-5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                        Matching requests
                    </p>
                    <p className="mt-2 font-display text-2xl font-bold text-ink">
                        {pagination.total.toLocaleString()}
                    </p>
                </div>

                <div className="rounded-2xl border border-line bg-cream p-5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                        Pending on this page
                    </p>
                    <p className="mt-2 font-display text-2xl font-bold text-amber-700">
                        {pendingCount}
                    </p>
                </div>

                <div className="rounded-2xl border border-line bg-cream p-5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                        Review required on this page
                    </p>
                    <p className="mt-2 font-display text-2xl font-bold text-orange-800">
                        {reviewCount}
                    </p>
                </div>
            </section>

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

                <div className="flex flex-wrap gap-2">
                    {STATUS_FILTERS.map((filter) => (
                        <button
                            key={filter.value}
                            type="button"
                            onClick={() =>
                                updateFilter(setStatusFilter, filter.value)
                            }
                            className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
                                statusFilter === filter.value
                                    ? "bg-ink text-cream"
                                    : "border border-line bg-paper text-muted hover:text-ink"
                            }`}
                        >
                            {filter.label}
                        </button>
                    ))}
                </div>
            </section>

            <section className="rounded-2xl border border-line bg-cream px-5 py-4">
                <p className="text-xs text-muted">Withdrawal value on this page</p>
                <p className="mt-1 font-display text-2xl font-bold text-ink">
                    {formatAmount(currentPageVolume)}
                </p>
                <p className="mt-1 text-xs text-muted">
                    This is the sum of the currently displayed records, not the total
                    amount across all matching withdrawals.
                </p>
            </section>

            <section className="overflow-hidden rounded-[2rem] border border-line bg-cream shadow-sm">
                <div className="flex items-center justify-between border-b border-line px-5 py-4">
                    <h2 className="font-semibold text-ink">Withdrawal requests</h2>
                    <span className="text-xs text-muted">
                        Page {pagination.page} of {Math.max(pagination.totalPages, 1)}
                    </span>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full min-w-[1200px] border-collapse text-left">
                        <thead>
                        <tr className="border-b border-line bg-paper/50 text-xs font-semibold uppercase tracking-wider text-muted">
                            <th className="px-5 py-4">User</th>
                            <th className="px-5 py-4">Reference</th>
                            <th className="px-5 py-4">Amount</th>
                            <th className="px-5 py-4">Craftad status</th>
                            <th className="px-5 py-4">Paystack status</th>
                            <th className="px-5 py-4">Requested</th>
                            <th className="px-5 py-4">Admin action</th>
                        </tr>
                        </thead>

                        <tbody className="divide-y divide-line text-sm">
                        {loading && withdrawals.length === 0 ? (
                            <tr>
                                <td colSpan="7" className="px-5 py-14 text-center text-muted">
                                    Loading withdrawal records...
                                </td>

                            </tr>
                        ) : withdrawals.length === 0 ? (
                            <tr>
                                <td colSpan="7" className="px-5 py-14 text-center text-muted">
                                    {error ? "Withdrawals could not be loaded." : "No matching withdrawal requests found."}
                                </td>
                            </tr>
                        ) : (
                            withdrawals.map((withdrawal) => (
                                <tr key={withdrawal._id} className="align-top transition-colors hover:bg-paper/40">
                                    <td className="px-5 py-4">
                                        <p className="font-semibold text-ink">
                                            {withdrawal.user?.fullName || "Unknown user"}
                                        </p>
                                        <p className="mt-1 text-xs text-muted">
                                            {withdrawal.user?.email || "No email"}
                                        </p>
                                        <p className="mt-1 text-xs capitalize text-muted">
                                            {withdrawal.user?.role || "Unknown role"}
                                        </p>
                                    </td>

                                    <td className="max-w-xs px-5 py-4">
                                        <p className="break-all font-mono text-xs font-semibold text-ink">
                                            {withdrawal.reference}
                                        </p>
                                        {withdrawal.description && (
                                            <p className="mt-1 text-xs text-muted">
                                                {withdrawal.description}
                                            </p>
                                        )}
                                    </td>

                                    <td className="whitespace-nowrap px-5 py-4 font-semibold text-ink">
                                        {formatAmount(withdrawal.amount)}
                                    </td>

                                    <td className="px-5 py-4">
                                        <WithdrawalStatus status={withdrawal.status} />
                                        {withdrawal.status === "requires_review" && withdrawal.description && (
                                            <p className="mt-2 max-w-xs text-xs leading-relaxed text-orange-800">
                                                {withdrawal.description}
                                            </p>
                                        )}
                                    </td>

                                    <td className="px-5 py-4">
                                        <TransferStatus status={withdrawal.paystack?.transferStatus} />
                                        {withdrawal.paystack?.lastWebhookAt && (
                                            <p className="mt-2 text-xs text-muted">
                                                Updated {formatDate(withdrawal.paystack.lastWebhookAt)}
                                            </p>
                                        )}
                                    </td>

                                    <td className="whitespace-nowrap px-5 py-4 text-xs text-muted">
                                        {formatDate(withdrawal.createdAt)}
                                    </td>
                                    <td className="px-5 py-4">
                                        {isSuperAdmin &&
                                        ["pending", "requires_review"].includes(withdrawal.status) ? (
                                            <button
                                                type="button"
                                                onClick={() => handleReconcile(withdrawal)}
                                                disabled={Boolean(reconcilingReference) || loading}
                                                className="inline-flex min-h-10 items-center justify-center gap-2 rounded-full bg-[#20382D] px-4 text-xs font-semibold text-white transition hover:bg-[#172A22] disabled:cursor-not-allowed disabled:opacity-50"
                                            >
                                                <RefreshCw
                                                    size={14}
                                                    className={
                                                        reconcilingReference === withdrawal.reference
                                                            ? "animate-spin"
                                                            : ""
                                                    }
                                                />
                                                {reconcilingReference === withdrawal.reference
                                                    ? "Checking Paystack…"
                                                    : "Verify with Paystack"}
                                            </button>
                                        ) : (
                                            <span className="text-xs text-muted">
       {["pending", "requires_review"].includes(withdrawal.status)
           ? "Super admin only"
           : "—"}
        </span>
                                        )}
                                    </td>
                                </tr>
                            ))
                        )}
                        </tbody>
                    </table>
                </div>

                <div className="flex flex-col gap-3 border-t border-line px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-xs text-muted">
                        Showing {withdrawals.length} of {pagination.total} matching withdrawals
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

            <p className="text-xs leading-relaxed text-muted">
                Moderators can view withdrawal records. Super admins can verify
                flagged transfers directly with Paystack. Confirmed failed or reversed
                transfers are refunded exactly once. Pending, unavailable or mismatched
                transfers remain under review.
            </p>
        </div>
    );
}
