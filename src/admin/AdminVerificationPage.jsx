import { useCallback, useEffect, useState } from "react";
import {
    CheckCircle2,
    FileText,
    RefreshCw,
    ShieldCheck,
    XCircle
} from "lucide-react";
import { craftad, listOf } from "../api";
import { useAdminSession } from "./AdminSession";

export function AdminVerificationPage() {
    const { token } = useAdminSession();

    const [verifications, setVerifications] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const [openingId, setOpeningId] = useState("");
    const [reviewingId, setReviewingId] = useState("");
    const [documentLinks, setDocumentLinks] = useState({});
    const [rejectionReasons, setRejectionReasons] = useState({});

    const loadVerifications = useCallback(async () => {
        if (!token) {
            setLoading(false);
            return;
        }

        try {
            setLoading(true);
            setError("");

            const res = await craftad.adminVerificationQueue(token);

            setVerifications(
                listOf(res, ["verifications"])
            );
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Could not load verification submissions."
            );
        } finally {
            setLoading(false);
        }
    }, [token]);

    useEffect(() => {
        loadVerifications();
    }, [loadVerifications]);

    async function openDocument(verification) {
        const artisan = verification.artisan;
        const artisanId = artisan?._id || artisan?.id || verification.artisanId;

        if (!artisanId) {
            setError("This verification submission has no valid artisan ID.");
            return;
        }

        try {
            setOpeningId(artisanId);
            setError("");
            setSuccess("");

            const res = await craftad.adminVerificationDocument(
                token,
                artisanId
            );

            const url = res.document?.url;

            if (!url) {
                throw new Error("The server did not return a document URL.");
            }

            setDocumentLinks((current) => ({
                ...current,
                [artisanId]: url
            }));

            setSuccess(
                "Document loaded. Review it before approving or rejecting this submission."
            );

            await loadVerifications();
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Could not retrieve this verification document."
            );
        } finally {
            setOpeningId("");
        }
    }

    async function approveVerification(verification) {
        const artisanId =
            verification.artisan?._id ||
            verification.artisan?.id ||
            verification.artisanId;

        if (!artisanId || !documentLinks[artisanId]) {
            setError("Open the verification document before approving.");
            return;
        }

        const confirmed = window.confirm(
            "Approve this artisan's identity verification?"
        );

        if (!confirmed) return;

        try {
            setReviewingId(artisanId);
            setError("");
            setSuccess("");

            const res = await craftad.adminApproveVerification(
                token,
                artisanId
            );

            setSuccess(res.message || "Artisan verification approved.");

            setDocumentLinks((current) => {
                const updated = { ...current };
                delete updated[artisanId];
                return updated;
            });

            await loadVerifications();
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Could not approve this verification."
            );
        } finally {
            setReviewingId("");
        }
    }

    async function rejectVerification(verification) {
        const artisanId =
            verification.artisan?._id ||
            verification.artisan?.id ||
            verification.artisanId;

        const rejectionReason = (
            rejectionReasons[artisanId] || ""
        ).trim();

        if (!artisanId || !documentLinks[artisanId]) {
            setError("Open the verification document before rejecting.");
            return;
        }

        if (!rejectionReason) {
            setError("A rejection reason is required.");
            return;
        }

        if (rejectionReason.length > 1000) {
            setError("The rejection reason cannot exceed 1,000 characters.");
            return;
        }

        try {
            setReviewingId(artisanId);
            setError("");
            setSuccess("");

            const res = await craftad.adminRejectVerification(
                token,
                artisanId,
                rejectionReason
            );

            setSuccess(res.message || "Artisan verification rejected.");

            setDocumentLinks((current) => {
                const updated = { ...current };
                delete updated[artisanId];
                return updated;
            });

            setRejectionReasons((current) => {
                const updated = { ...current };
                delete updated[artisanId];
                return updated;
            });

            await loadVerifications();
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Could not reject this verification."
            );
        } finally {
            setReviewingId("");
        }
    }

    return (
        <div className="space-y-8 pb-12">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-copper">
                        Administration
                    </p>

                    <h1 className="mt-1 font-display text-3xl tracking-tight text-ink">
                        Artisan verification
                    </h1>

                    <p className="mt-2 max-w-2xl text-sm text-muted">
                        Review submitted identity documents before approving or rejecting an artisan's verification.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={loadVerifications}
                    disabled={loading}
                    className="inline-flex items-center gap-2 self-start rounded-full border border-line bg-cream px-5 py-2.5 text-sm font-medium text-ink shadow-sm transition hover:border-copper disabled:opacity-50"
                >
                    <RefreshCw
                        size={16}
                        className={loading ? "animate-spin" : ""}
                    />
                    Refresh queue
                </button>
            </div>

            {error && (
                <div
                    role="alert"
                    className="rounded-2xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-700 dark:text-red-400"
                >
                    {error}
                </div>
            )}

            {success && (
                <div
                    role="status"
                    className="rounded-2xl border border-line bg-cream p-4 text-sm text-ink"
                >
                    {success}
                </div>
            )}

            <div className="rounded-3xl border border-line bg-cream p-5 shadow-sm sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h2 className="font-display text-xl font-semibold text-ink">
                            Verification queue
                        </h2>
                        <p className="mt-1 text-sm text-muted">
                            Submissions awaiting an administrator's decision.
                        </p>
                    </div>

                    <span className="rounded-full border border-line bg-paper px-3 py-1.5 text-xs font-semibold text-ink">
                        {verifications.length} submission{verifications.length === 1 ? "" : "s"}
                    </span>
                </div>

                {loading ? (
                    <p className="py-10 text-center text-sm text-muted">
                        Loading verification submissions...
                    </p>
                ) : verifications.length === 0 ? (
                    <div className="py-14 text-center">
                        <ShieldCheck
                            size={34}
                            className="mx-auto text-muted"
                        />
                        <h3 className="mt-4 font-semibold text-ink">
                            No pending reviews
                        </h3>
                        <p className="mt-1 text-sm text-muted">
                            New artisan verification submissions will appear here.
                        </p>
                    </div>
                ) : (
                    <div className="mt-6 space-y-4">
                        {verifications.map((verification) => {
                            const artisan = verification.artisan || {};
                            const artisanId =
                                artisan._id ||
                                artisan.id ||
                                verification.artisanId;

                            const documentUrl = documentLinks[artisanId];
                            const isOpening = openingId === artisanId;
                            const isReviewing = reviewingId === artisanId;
                            const isUnderReview =
                                verification.status === "under_review";

                            return (
                                <article
                                    key={verification._id || artisanId}
                                    className="rounded-2xl border border-line bg-paper p-5"
                                >
                                    <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                                        <div className="min-w-0">
                                            <h3 className="break-words font-semibold text-ink">
                                                {artisan.fullName || "Unknown artisan"}
                                            </h3>

                                            <p className="mt-1 break-all text-sm text-muted">
                                                {artisan.email || "No email provided"}
                                            </p>

                                            <div className="mt-3 flex flex-wrap gap-2 text-xs">
                                                <span className="rounded-full border border-line bg-cream px-3 py-1 capitalize text-ink">
                                                    {(verification.documentType || "Document type unavailable")
                                                        .replaceAll("_", " ")}
                                                </span>

                                                <span className={`rounded-full border px-3 py-1 capitalize ${
                                                    isUnderReview
                                                        ? "border-amber-500/20 bg-amber-500/10 text-amber-700 dark:text-amber-400"
                                                        : "border-line bg-cream text-muted"
                                                }`}>
                                                    {(verification.status || "unknown").replaceAll("_", " ")}
                                                </span>
                                            </div>

                                            <p className="mt-3 text-xs text-muted">
                                                Submitted:{" "}
                                                {verification.submittedAt
                                                    ? new Date(verification.submittedAt).toLocaleString()
                                                    : verification.createdAt
                                                        ? new Date(verification.createdAt).toLocaleString()
                                                        : "Date unavailable"}
                                            </p>
                                        </div>

                                        <button
                                            type="button"
                                            disabled={isOpening || isReviewing}
                                            onClick={() => openDocument(verification)}
                                            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full border border-line bg-cream px-4 py-2.5 text-sm font-semibold text-ink transition hover:border-copper disabled:opacity-50"
                                        >
                                            <FileText size={16} />
                                            {isOpening
                                                ? "Loading document..."
                                                : documentUrl
                                                    ? "Refresh document link"
                                                    : "Review document"}
                                        </button>
                                    </div>

                                    {documentUrl && (
                                        <div className="mt-5 rounded-2xl border border-line bg-cream p-4">
                                            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                                <div>
                                                    <p className="text-sm font-semibold text-ink">
                                                        Document ready for review
                                                    </p>
                                                    <p className="mt-1 text-xs text-muted">
                                                        This secure link expires after five minutes.
                                                    </p>
                                                </div>

                                                <a
                                                    href={documentUrl}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="inline-flex items-center justify-center gap-2 rounded-full bg-copper px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-copper-deep"
                                                >
                                                    <FileText size={16} />
                                                    Open identity document
                                                </a>
                                            </div>

                                            <div className="mt-5">
                                                <label
                                                    htmlFor={`rejection-${artisanId}`}
                                                    className="mb-2 block text-sm font-medium text-ink"
                                                >
                                                    Rejection reason
                                                </label>

                                                <textarea
                                                    id={`rejection-${artisanId}`}
                                                    value={rejectionReasons[artisanId] || ""}
                                                    onChange={(event) =>
                                                        setRejectionReasons((current) => ({
                                                            ...current,
                                                            [artisanId]: event.target.value
                                                        }))
                                                    }
                                                    maxLength={1000}
                                                    rows={3}
                                                    placeholder="Explain clearly why this document cannot be accepted..."
                                                    className="w-full rounded-xl border border-line bg-paper px-3 py-3 text-sm text-ink outline-none transition placeholder:text-muted focus:border-copper"
                                                />

                                                <p className="mt-1 text-right text-xs text-muted">
                                                    {(rejectionReasons[artisanId] || "").length}/1000
                                                </p>
                                            </div>

                                            <div className="mt-4 flex flex-wrap gap-3">
                                                <button
                                                    type="button"
                                                    disabled={isReviewing || !isUnderReview}
                                                    onClick={() => approveVerification(verification)}
                                                    className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                                                >
                                                    <CheckCircle2 size={16} />
                                                    {isReviewing ? "Processing..." : "Approve artisan"}
                                                </button>

                                                <button
                                                    type="button"
                                                    disabled={isReviewing || !isUnderReview}
                                                    onClick={() => rejectVerification(verification)}
                                                    className="inline-flex items-center gap-2 rounded-full border border-red-500/30 bg-red-500/10 px-5 py-2.5 text-sm font-semibold text-red-700 transition hover:bg-red-500/20 disabled:cursor-not-allowed disabled:opacity-50 dark:text-red-400"
                                                >
                                                    <XCircle size={16} />
                                                    Reject submission
                                                </button>
                                            </div>

                                            {!isUnderReview && (
                                                <p className="mt-3 text-xs text-muted">
                                                    Refresh the queue after opening the document. Decisions are only available when the submission is under review.
                                                </p>
                                            )}
                                        </div>
                                    )}
                                </article>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
}