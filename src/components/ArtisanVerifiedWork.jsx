
import { useCallback, useEffect, useMemo, useState } from "react";
import {
    AlertCircle,
    CheckCircle2,
    Clock3,
    ImagePlus,
    LoaderCircle,
    Pencil,
    RefreshCw,
    Send,
    ShieldCheck,
    X
} from "lucide-react";
import { craftad } from "../api";

const STATUS_DETAILS = {
    draft: {
        label: "Draft",
        description: "Only you can see this showcase. Submit it for customer consent when ready.",
        className: "bg-subtle text-muted"
    },
    pending_consent: {
        label: "Awaiting customer consent",
        description: "The customer has been asked to review this work. It is not public yet.",
        className: "bg-warning-soft text-warning"
    },
    published: {
        label: "Published",
        description: "The customer approved this version and it can appear publicly.",
        className: "bg-success-soft text-success"
    },
    rejected: {
        label: "Not approved",
        description: "The customer did not approve this submission. You can edit it and request consent again.",
        className: "bg-danger-soft text-danger"
    },
    withdrawn: {
        label: "Consent withdrawn",
        description: "The customer withdrew permission. Edit the showcase if you want to submit a new version.",
        className: "bg-subtle text-muted"
    }
};

function getErrorMessage(error, fallback) {
    return error?.message || fallback;
}

function formatDate(value) {
    if (!value) return "—";

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "—";

    return date.toLocaleDateString("en-NG", {
        day: "numeric",
        month: "short",
        year: "numeric"
    });
}

function getJobLocation(job) {
    const location = job?.location;

    if (typeof location === "string") return location;
    if (location && typeof location === "object") {
        return [
            location.area,
            location.city,
            location.state
        ].filter(Boolean).join(", ");
    }

    return "";
}

export function ArtisanVerifiedWork({ token, active }) {
    const [jobs, setJobs] = useState([]);
    const [showcases, setShowcases] = useState([]);
    const [loading, setLoading] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const [saving, setSaving] = useState(false);
    const [requestingConsentId, setRequestingConsentId] = useState("");
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");
    const [formOpen, setFormOpen] = useState(false);
    const [editingShowcase, setEditingShowcase] = useState(null);
    const [selectedJobId, setSelectedJobId] = useState("");
    const [description, setDescription] = useState("");
    const [files, setFiles] = useState([]);
    const [fileInputKey, setFileInputKey] = useState(0);

    const loadData = useCallback(async (manual = false) => {
        if (!token) return;

        if (manual) {
            setRefreshing(true);
        } else {
            setLoading(true);
        }

        setError("");

        try {
            const [jobsResult, showcasesResult] = await Promise.all([
                craftad.myJobs(token),
                craftad.myWorkShowcases(token, 1, 20)
            ]);

            setJobs(Array.isArray(jobsResult?.jobs) ? jobsResult.jobs : []);
            setShowcases(
                Array.isArray(showcasesResult?.items)
                    ? showcasesResult.items
                    : []
            );
        } catch (loadError) {
            setError(
                getErrorMessage(
                    loadError,
                    "Unable to load your verified work. Please try again."
                )
            );
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [token]);

    useEffect(() => {
        if (active) {
            loadData();
        }
    }, [active, loadData]);

    const existingJobIds = useMemo(
        () => new Set(showcases.map((item) => String(item.job?.id || ""))),
        [showcases]
    );

    const eligibleJobs = useMemo(
        () => jobs.filter((job) => (
            job.verifiedWork?.isVerified === true &&
            Boolean(job.verifiedWork?.escrow) &&
            Boolean(job.verifiedWork?.payoutTransaction) &&
            !existingJobIds.has(String(job._id || job.id))
        )),
        [jobs, existingJobIds]
    );

    function resetForm() {
        setFormOpen(false);
        setEditingShowcase(null);
        setSelectedJobId("");
        setDescription("");
        setFiles([]);
        setFileInputKey((current) => current + 1);
    }

    function startCreate() {
        setError("");
        setNotice("");
        setEditingShowcase(null);
        setSelectedJobId("");
        setDescription("");
        setFiles([]);
        setFileInputKey((current) => current + 1);
        setFormOpen(true);
    }

    function startEdit(showcase) {
        setError("");
        setNotice("");
        setEditingShowcase(showcase);
        setSelectedJobId(String(showcase.job?.id || ""));
        setDescription(showcase.description || "");
        setFiles([]);
        setFileInputKey((current) => current + 1);
        setFormOpen(true);
    }

    function handleFileChange(event) {
        const selected = Array.from(event.target.files || []);

        if (selected.length > 10) {
            setError("Choose no more than 10 images.");
            event.target.value = "";
            return;
        }

        const invalidFile = selected.find((file) => (
            !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
            file.size > 5 * 1024 * 1024
        ));

        if (invalidFile) {
            setError(
                "Use JPEG, PNG, or WebP images. Each image must be 5 MB or smaller."
            );
            event.target.value = "";
            return;
        }

        setError("");
        setFiles(selected);
    }

    async function handleSubmit(event) {
        event.preventDefault();
        setError("");
        setNotice("");

        const cleanDescription = description.trim();

        if (cleanDescription.length < 10 || cleanDescription.length > 2000) {
            setError("Your description must be between 10 and 2,000 characters.");
            return;
        }

        if (!editingShowcase && !selectedJobId) {
            setError("Select an eligible completed job first.");
            return;
        }

        if (!editingShowcase && files.length === 0) {
            setError("Add at least one image to create your showcase.");
            return;
        }

        const formData = new FormData();
        formData.append("description", cleanDescription);

        if (!editingShowcase) {
            formData.append("jobId", selectedJobId);
        }

        files.forEach((file) => formData.append("images", file));

        setSaving(true);

        try {
            if (editingShowcase) {
                await craftad.updateWorkShowcase(
                    token,
                    editingShowcase.id,
                    formData
                );
                setNotice(
                    "Showcase updated. Its previous consent has been reset. Request customer consent again before it can be published."
                );
            } else {
                await craftad.createWorkShowcase(token, formData);
                setNotice(
                    "Showcase created as a draft. Review it and request customer consent when ready."
                );
            }

            resetForm();
            await loadData();
        } catch (submitError) {
            setError(
                getErrorMessage(
                    submitError,
                    "Unable to save your work showcase."
                )
            );
        } finally {
            setSaving(false);
        }
    }

    async function handleRequestConsent(showcase) {
        const confirmed = window.confirm(
            "Send this showcase to the customer for approval? It will not be published unless the customer approves it."
        );

        if (!confirmed) return;

        setError("");
        setNotice("");
        setRequestingConsentId(showcase.id);

        try {
            await craftad.requestWorkShowcaseConsent(token, showcase.id);
            setNotice("Consent request sent. The showcase is awaiting the customer's decision.");
            await loadData();
        } catch (requestError) {
            setError(
                getErrorMessage(
                    requestError,
                    "Unable to request customer consent."
                )
            );
        } finally {
            setRequestingConsentId("");
        }
    }

    if (!active) return null;

    return (
        <section className="space-y-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-copper">
                        Your Craftad track record
                    </p>
                    <h2 className="mt-2 font-display text-2xl font-semibold text-ink sm:text-3xl">
                        Verified Work
                    </h2>
                    <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
                        Showcase completed Craftad jobs with verified payment.
                        Each showcase needs the customer's permission before it
                        can appear publicly.
                    </p>
                </div>

                <div className="flex flex-wrap gap-2">
                    <button
                        type="button"
                        onClick={() => loadData(true)}
                        disabled={loading || refreshing}
                        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-line bg-paper px-4 text-sm font-semibold text-ink transition hover:border-copper disabled:opacity-50"
                    >
                        <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} />
                        Refresh
                    </button>

                    <button
                        type="button"
                        onClick={startCreate}
                        disabled={eligibleJobs.length === 0 || loading}
                        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-white transition hover:bg-copper disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        <ImagePlus size={17} />
                        Add verified work
                    </button>
                </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-2xl border border-line bg-paper p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                        Total showcases
                    </p>
                    <p className="mt-2 font-display text-3xl font-semibold text-ink">
                        {showcases.length}
                    </p>
                </div>
                <div className="rounded-2xl border border-line bg-paper p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                        Published
                    </p>
                    <p className="mt-2 font-display text-3xl font-semibold text-ink">
                        {showcases.filter((item) => item.status === "published").length}
                    </p>
                </div>
                <div className="rounded-2xl border border-line bg-paper p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                        Eligible jobs
                    </p>
                    <p className="mt-2 font-display text-3xl font-semibold text-ink">
                        {eligibleJobs.length}
                    </p>
                </div>
            </div>

            {error && (
                <div role="alert" className="flex gap-3 rounded-xl border border-danger/20 bg-danger-soft p-4 text-sm text-danger">
                    <AlertCircle size={18} className="mt-0.5 shrink-0" />
                    <p>{error}</p>
                </div>
            )}

            {notice && (
                <div role="status" className="flex gap-3 rounded-xl border border-success/20 bg-success-soft p-4 text-sm text-success">
                    <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
                    <p>{notice}</p>
                </div>
            )}

            {formOpen && (
                <form
                    onSubmit={handleSubmit}
                    className="space-y-5 rounded-2xl border border-copper/30 bg-paper p-5 shadow-card sm:p-6"
                >
                    <div className="flex items-start justify-between gap-3">
                        <div>
                            <h3 className="font-display text-xl font-semibold text-ink">
                                {editingShowcase ? "Edit verified work" : "Create a work showcase"}
                            </h3>
                            <p className="mt-1 text-sm text-muted">
                                {editingShowcase
                                    ? "Update the description or replace the images."
                                    : "Choose one eligible Craftad job and add images of the completed work."}
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={resetForm}
                            className="rounded-full p-2 text-muted transition hover:bg-subtle hover:text-ink"
                            aria-label="Close form"
                        >
                            <X size={19} />
                        </button>
                    </div>

                    {editingShowcase ? (
                        <div className="rounded-xl bg-subtle p-4">
                            <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                                Linked job
                            </p>
                            <p className="mt-1 text-sm font-semibold text-ink">
                                {editingShowcase.job?.title || "Craftad job"}
                            </p>
                        </div>
                    ) : (
                        <label className="block space-y-2">
                            <span className="text-sm font-semibold text-ink">
                                Eligible completed job
                            </span>
                            <select
                                value={selectedJobId}
                                onChange={(event) => setSelectedJobId(event.target.value)}
                                required
                                className="min-h-12 w-full rounded-xl border border-line bg-cream px-3 text-sm text-ink outline-none focus:border-copper"
                            >
                                <option value="">Select a job</option>
                                {eligibleJobs.map((job) => (
                                    <option key={job._id || job.id} value={job._id || job.id}>
                                        {job.title || "Untitled job"} — {job.category || "General"}
                                    </option>
                                ))}
                            </select>
                        </label>
                    )}

                    <label className="block space-y-2">
                        <span className="text-sm font-semibold text-ink">
                            Work description
                        </span>
                        <textarea
                            value={description}
                            onChange={(event) => setDescription(event.target.value)}
                            minLength={10}
                            maxLength={2000}
                            rows={5}
                            required
                            placeholder="Describe the work you completed, the problem you solved, and the result..."
                            className="w-full rounded-xl border border-line bg-cream p-3 text-sm leading-6 text-ink outline-none focus:border-copper"
                        />
                        <span className="block text-right text-xs text-muted">
                            {description.length}/2,000 characters
                        </span>
                    </label>

                    <div className="space-y-2">
                        <label className="block text-sm font-semibold text-ink">
                            {editingShowcase ? "Replace images (optional)" : "Work images"}
                        </label>
                        {editingShowcase && (
                            <p className="text-xs leading-5 text-warning">
                                Selecting new images replaces the entire existing image collection. Any edit resets customer consent.
                            </p>
                        )}
                        <input
                            key={fileInputKey}
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            multiple
                            onChange={handleFileChange}
                            className="block w-full rounded-xl border border-line bg-cream p-3 text-sm text-muted file:mr-3 file:rounded-full file:border-0 file:bg-ink file:px-4 file:py-2 file:text-xs file:font-semibold file:text-white"
                        />
                        <p className="text-xs text-muted">
                            JPEG, PNG, or WebP. Maximum 10 images, 5 MB each.
                            {editingShowcase && files.length === 0
                                ? " Leave this empty to keep the current images."
                                : ""}
                        </p>
                        {files.length > 0 && (
                            <p className="text-xs font-medium text-ink">
                                {files.length} replacement image(s) selected.
                            </p>
                        )}
                    </div>

                    {editingShowcase && (
                        <div className="flex gap-2 rounded-xl border border-warning/20 bg-warning-soft p-4 text-sm text-warning">
                            <AlertCircle size={18} className="mt-0.5 shrink-0" />
                            <p>
                                Saving any edit resets the showcase to Draft.
                                The customer must approve the updated version
                                before it can be published again.
                            </p>
                        </div>
                    )}

                    <div className="flex flex-wrap justify-end gap-2">
                        <button
                            type="button"
                            onClick={resetForm}
                            disabled={saving}
                            className="min-h-11 rounded-full border border-line px-5 text-sm font-semibold text-ink disabled:opacity-50"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={saving}
                            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-white transition hover:bg-copper disabled:opacity-50"
                        >
                            {saving && <LoaderCircle size={16} className="animate-spin" />}
                            {saving ? "Saving..." : editingShowcase ? "Save changes" : "Create draft"}
                        </button>
                    </div>
                </form>
            )}

            {loading ? (
                <div className="flex items-center justify-center gap-3 rounded-2xl border border-line bg-paper p-12 text-sm text-muted">
                    <LoaderCircle size={19} className="animate-spin" />
                    Loading your verified work...
                </div>
            ) : showcases.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-line bg-paper px-6 py-12 text-center">
                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-subtle text-muted">
                        <ShieldCheck size={25} />
                    </div>
                    <h3 className="mt-4 font-display text-xl font-semibold text-ink">
                        No verified work showcases yet
                    </h3>
                    <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-muted">
                        Once a Craftad job has verified work and successful payout,
                        you can create a showcase. The customer must approve it
                        before it becomes public.
                    </p>
                    {eligibleJobs.length > 0 && (
                        <button
                            type="button"
                            onClick={startCreate}
                            className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-white hover:bg-copper"
                        >
                            <ImagePlus size={17} />
                            Create your first showcase
                        </button>
                    )}
                </div>
            ) : (
                <div className="grid gap-5 xl:grid-cols-2">
                    {showcases.map((showcase) => {
                        const status = STATUS_DETAILS[showcase.status] || STATUS_DETAILS.draft;
                        const canRequestConsent = ["draft", "rejected", "withdrawn"].includes(showcase.status);
                        const isRequesting = requestingConsentId === showcase.id;

                        return (
                            <article
                                key={showcase.id}
                                className="overflow-hidden rounded-2xl border border-line bg-paper shadow-card"
                            >
                                {showcase.images?.length > 0 ? (
                                    <div className="grid grid-cols-3 gap-1 bg-subtle p-1">
                                        {showcase.images.slice(0, 3).map((image, index) => (
                                            <img
                                                key={`${showcase.id}-${index}`}
                                                src={image.url}
                                                alt={`Showcase image ${index + 1}`}
                                                loading="lazy"
                                                className="h-36 w-full rounded-lg object-cover"
                                            />
                                        ))}
                                    </div>
                                ) : (
                                    <div className="flex h-32 items-center justify-center bg-subtle text-muted">
                                        <ImagePlus size={28} />
                                    </div>
                                )}

                                <div className="space-y-4 p-5">
                                    <div className="flex flex-wrap items-start justify-between gap-3">
                                        <div className="min-w-0">
                                            <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                                                Linked Craftad job
                                            </p>
                                            <h3 className="mt-1 break-words font-display text-lg font-semibold text-ink">
                                                {showcase.job?.title || "Craftad job"}
                                            </h3>
                                            <p className="mt-1 text-xs text-muted">
                                                {showcase.job?.category || "General"}
                                                {getJobLocation(showcase.job)
                                                    ? ` · ${getJobLocation(showcase.job)}`
                                                    : ""}
                                            </p>
                                        </div>
                                        <span className={`inline-flex shrink-0 items-center rounded-full px-3 py-1.5 text-xs font-semibold ${status.className}`}>
                                            {status.label}
                                        </span>
                                    </div>

                                    <p className="whitespace-pre-line text-sm leading-6 text-muted">
                                        {showcase.description}
                                    </p>

                                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-3 text-xs text-muted">
                                        <span>{showcase.mediaCount} image(s)</span>
                                        <span>Updated {formatDate(showcase.updatedAt)}</span>
                                        {showcase.publishedAt && (
                                            <span>Published {formatDate(showcase.publishedAt)}</span>
                                        )}
                                    </div>

                                    <p className="text-xs leading-5 text-muted">
                                        {status.description}
                                    </p>

                                    <div className="flex flex-wrap gap-2">
                                        <button
                                            type="button"
                                            onClick={() => startEdit(showcase)}
                                            disabled={showcase.status === "pending_consent"}
                                            className="inline-flex min-h-10 items-center gap-2 rounded-full border border-line px-4 text-xs font-semibold text-ink transition hover:border-copper disabled:cursor-not-allowed disabled:opacity-40"
                                            title={showcase.status === "pending_consent" ? "Wait for the customer's decision before editing." : "Edit showcase"}
                                        >
                                            <Pencil size={14} />
                                            Edit
                                        </button>

                                        {canRequestConsent && (
                                            <button
                                                type="button"
                                                onClick={() => handleRequestConsent(showcase)}
                                                disabled={isRequesting || showcase.mediaCount < 1}
                                                className="inline-flex min-h-10 items-center gap-2 rounded-full bg-ink px-4 text-xs font-semibold text-white transition hover:bg-copper disabled:cursor-not-allowed disabled:opacity-50"
                                            >
                                                {isRequesting ? (
                                                    <LoaderCircle size={14} className="animate-spin" />
                                                ) : (
                                                    <Send size={14} />
                                                )}
                                                {isRequesting ? "Sending..." : "Request consent"}
                                            </button>
                                        )}

                                        {showcase.status === "pending_consent" && (
                                            <span className="inline-flex min-h-10 items-center gap-2 rounded-full bg-warning-soft px-4 text-xs font-semibold text-warning">
                                                <Clock3 size={14} />
                                                Waiting for customer
                                            </span>
                                        )}

                                        {showcase.status === "published" && (
                                            <span className="inline-flex min-h-10 items-center gap-2 rounded-full bg-success-soft px-4 text-xs font-semibold text-success">
                                                <CheckCircle2 size={14} />
                                                Customer approved
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </article>
                        );
                    })}
                </div>
            )}

            {!loading && eligibleJobs.length === 0 && showcases.length > 0 && (
                <p className="text-xs leading-5 text-muted">
                    No additional eligible jobs are available for a new showcase right now.
                    Existing showcases can still be managed above.
                </p>
            )}
        </section>
    );
}
