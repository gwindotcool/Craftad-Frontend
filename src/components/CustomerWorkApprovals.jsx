
import { useCallback, useEffect, useState } from "react";
import {
    AlertCircle,
    CheckCircle2,
    Clock3,
    Image as ImageIcon,
    LoaderCircle,
    RefreshCw,
    ShieldCheck,
    X
} from "lucide-react";
import { craftad } from "../api";

export function CustomerWorkApprovals({ token }) {
    const [requests, setRequests] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");
    const [selectedId, setSelectedId] = useState("");
    const [preview, setPreview] = useState(null);
    const [previewLoading, setPreviewLoading] = useState(false);
    const [decisionBusy, setDecisionBusy] = useState(false);
    const [reason, setReason] = useState("");

    const loadRequests = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            const response = await craftad.customerWorkConsentRequests(
                token,
                1,
                10
            );

            setRequests(response.items || []);
        } catch (err) {
            setError(err.message || "Unable to load work approval requests.");
        } finally {
            setLoading(false);
        }
    }, [token]);

    useEffect(() => {
        loadRequests();
    }, [loadRequests]);

    const openPreview = async (showcaseId) => {
        setSelectedId(showcaseId);
        setPreview(null);
        setReason("");
        setError("");
        setPreviewLoading(true);

        try {
            const response = await craftad.customerWorkConsentPreview(
                token,
                showcaseId
            );

            setPreview(response.preview);
        } catch (err) {
            setError(err.message || "Unable to load this work preview.");
        } finally {
            setPreviewLoading(false);
        }
    };

    const closePreview = () => {
        setSelectedId("");
        setPreview(null);
        setReason("");
    };

    const submitDecision = async (decision) => {
        if (!selectedId || decisionBusy) return;

        const confirmation = decision === "approved"
            ? "Approve this work for public display on the artisan's profile?"
            : "Reject this work showcase? It will not be published.";

        if (!window.confirm(confirmation)) return;

        setDecisionBusy(true);
        setError("");
        setNotice("");

        try {
            const response = await craftad.respondToWorkShowcaseConsent(
                token,
                selectedId,
                decision,
                reason.trim()
            );

            closePreview();
            setNotice(
                response.message ||
                (decision === "approved"
                    ? "Work showcase approved."
                    : "Work showcase rejected.")
            );

            await loadRequests();
        } catch (err) {
            setError(err.message || "Unable to submit your decision.");
        } finally {
            setDecisionBusy(false);
        }
    };

    return (
        <section className="rounded-3xl border border-line bg-cream p-5 shadow-card sm:p-7">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-copper">
                        Customer permissions
                    </p>
                    <h2 className="mt-1 font-display text-2xl font-semibold text-ink sm:text-3xl">
                        Work Approval Requests
                    </h2>
                    <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted">
                        Review the photos and description an artisan wants to
                        display publicly as completed Craftad work. Nothing is
                        published without your approval.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={loadRequests}
                    disabled={loading}
                    className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-full border border-line bg-paper px-4 text-xs font-semibold text-ink transition hover:border-copper disabled:opacity-50"
                >
                    <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
                    Refresh
                </button>
            </div>

            {error && (
                <div role="alert" className="mt-5 flex gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                    <AlertCircle size={17} className="mt-0.5 shrink-0" />
                    {error}
                </div>
            )}

            {notice && (
                <div role="status" className="mt-5 flex gap-2 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-800">
                    <CheckCircle2 size={17} className="mt-0.5 shrink-0" />
                    {notice}
                </div>
            )}

            <div className="mt-6 space-y-3">
                {loading ? (
                    <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted">
                        <LoaderCircle size={18} className="animate-spin" />
                        Loading approval requests...
                    </div>
                ) : requests.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-line-strong bg-paper px-5 py-10 text-center">
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-subtle text-muted">
                            <ShieldCheck size={23} />
                        </div>
                        <h3 className="mt-4 font-display text-lg font-semibold text-ink">
                            No approval requests
                        </h3>
                        <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted">
                            When an artisan asks permission to showcase completed
                            work from one of your jobs, the request will appear here.
                        </p>
                    </div>
                ) : (
                    requests.map((item) => (
                        <article
                            key={item.showcaseId}
                            className="flex flex-col gap-4 rounded-2xl border border-line bg-paper p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
                        >
                            <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-[10px] font-semibold uppercase tracking-wide text-amber-800">
                                        <Clock3 size={12} />
                                        Awaiting your approval
                                    </span>
                                    <span className="text-xs text-muted">
                                        {item.imageCount} {item.imageCount === 1 ? "photo" : "photos"}
                                    </span>
                                </div>

                                <h3 className="mt-3 font-semibold text-ink">
                                    Work submitted by {item.artisan?.name || "an artisan"}
                                </h3>

                                <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-muted">
                                    {item.description}
                                </p>

                                {item.requestedAt && (
                                    <p className="mt-2 text-xs text-muted">
                                        Requested {new Date(item.requestedAt).toLocaleDateString()}
                                    </p>
                                )}
                            </div>

                            <button
                                type="button"
                                onClick={() => openPreview(item.showcaseId)}
                                className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-full bg-copper px-5 text-xs font-semibold text-white transition hover:bg-copper-deep"
                            >
                                Review work
                            </button>
                        </article>
                    ))
                )}
            </div>

            {selectedId && (
                <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/60 p-3 sm:p-6">
                    <section
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="work-approval-title"
                        className="my-auto w-full max-w-2xl rounded-3xl bg-cream p-5 shadow-raised sm:p-7"
                    >
                        <div className="flex items-start justify-between gap-4">
                            <div>
                                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-copper">
                                    Consent review
                                </p>
                                <h2 id="work-approval-title" className="mt-1 font-display text-2xl font-semibold text-ink">
                                    Review submitted work
                                </h2>
                                <p className="mt-2 text-sm text-muted">
                                    Check the actual images and description before making your decision.
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={closePreview}
                                disabled={decisionBusy}
                                aria-label="Close review"
                                className="rounded-full border border-line bg-paper p-2 text-muted hover:text-ink"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        {previewLoading ? (
                            <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted">
                                <LoaderCircle size={18} className="animate-spin" />
                                Loading submitted work...
                            </div>
                        ) : preview ? (
                            <>
                                <div className="mt-6 rounded-2xl border border-line bg-paper p-4">
                                    <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                                        Artisan's description
                                    </p>
                                    <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-ink">
                                        {preview.description}
                                    </p>
                                </div>

                                <div className="mt-5">
                                    <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-ink">
                                        <ImageIcon size={17} />
                                        Submitted photos ({preview.images?.length || 0})
                                    </div>

                                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                                        {(preview.images || []).map((image, index) => (
                                            <a
                                                key={`${image.url}-${index}`}
                                                href={image.url}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="overflow-hidden rounded-xl border border-line bg-subtle"
                                            >
                                                <img
                                                    src={image.url}
                                                    alt={`Submitted work ${index + 1}`}
                                                    className="aspect-square h-full w-full object-cover"
                                                />
                                            </a>
                                        ))}
                                    </div>
                                </div>

                                <div className="mt-5">
                                    <label htmlFor="work-rejection-reason" className="text-sm font-semibold text-ink">
                                        Reason or comment (optional)
                                    </label>
                                    <textarea
                                        id="work-rejection-reason"
                                        value={reason}
                                        onChange={(event) => setReason(event.target.value)}
                                        maxLength={1000}
                                        rows={3}
                                        placeholder="Add a comment if you want to explain your decision..."
                                        className="mt-2 w-full rounded-xl border border-line bg-paper p-3 text-sm text-ink outline-none focus:border-copper"
                                    />
                                    <p className="mt-1 text-right text-xs text-muted">
                                        {reason.length}/1000
                                    </p>
                                </div>

                                <div className="mt-6 rounded-xl border border-line bg-paper p-4">
                                    <p className="text-xs leading-relaxed text-muted">
                                        Approving allows this exact description and these photos
                                        to appear publicly on the artisan's Craftad profile.
                                        You can withdraw consent later.
                                    </p>
                                </div>

                                <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                                    <button
                                        type="button"
                                        onClick={() => submitDecision("rejected")}
                                        disabled={decisionBusy}
                                        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-red-200 bg-paper px-5 text-xs font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-50"
                                    >
                                        {decisionBusy ? <LoaderCircle size={15} className="animate-spin" /> : <X size={15} />}
                                        Reject
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => submitDecision("approved")}
                                        disabled={decisionBusy}
                                        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-copper px-5 text-xs font-semibold text-white transition hover:bg-copper-deep disabled:opacity-50"
                                    >
                                        {decisionBusy ? <LoaderCircle size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}
                                        Approve for public display
                                    </button>
                                </div>
                            </>
                        ) : (
                            <div className="py-10 text-center text-sm text-muted">
                                The preview could not be loaded. Close this window and try again.
                            </div>
                        )}
                    </section>
                </div>
            )}
        </section>
    );
}
