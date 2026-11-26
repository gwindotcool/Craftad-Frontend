import { useCallback, useEffect, useRef, useState } from "react";
import { ImagePlus, LoaderCircle, Trash2, UploadCloud } from "lucide-react";
import { craftad } from "../api";

const MAX_IMAGES = 10;
const MAX_SIZE = 5 * 1024 * 1024;
const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];

export function ArtisanPortfolioManager({ token, profileExists = false }) {
    const [media, setMedia] = useState([]);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [file, setFile] = useState(null);
    const [caption, setCaption] = useState("");
    const [note, setNote] = useState({ type: "", text: "" });
    const fileInputRef = useRef(null);

    const loadPortfolio = useCallback(async () => {
        setLoading(true);
        try {
            const response = await craftad.artisanPortfolio(token);
            setMedia(Array.isArray(response.media) ? response.media : []);
        } catch (error) {
            setNote({ type: "error", text: error.message || "Unable to load your portfolio." });
        } finally {
            setLoading(false);
        }
    }, [token]);

    useEffect(() => {
        let cancelled = false;
        Promise.resolve().then(() => {
            if (!cancelled) loadPortfolio();
        });
        return () => { cancelled = true; };
    }, [loadPortfolio]);

    async function handleUpload(event) {
        event.preventDefault();
        setNote({ type: "", text: "" });
        if (!file) {
            setNote({ type: "error", text: "Choose an image before uploading." });
            return;
        }
        if (!ACCEPTED_TYPES.includes(file.type)) {
            setNote({ type: "error", text: "Use a JPEG, PNG, or WebP image." });
            return;
        }
        if (file.size > MAX_SIZE) {
            setNote({ type: "error", text: "Images must be 5 MB or smaller." });
            return;
        }

        setBusy(true);
        const body = new FormData();
        body.append("image", file);
        body.append("caption", caption.trim());
        try {
            await craftad.uploadArtisanPortfolio(token, body);
            setFile(null);
            setCaption("");
            if (fileInputRef.current) fileInputRef.current.value = "";
            await loadPortfolio();
            setNote({ type: "success", text: "Portfolio image uploaded." });
        } catch (error) {
            setNote({ type: "error", text: error.message || "Image upload failed." });
        } finally {
            setBusy(false);
        }
    }

    async function handleDelete(mediaId) {
        if (!window.confirm("Remove this image from your portfolio?")) return;
        setBusy(true);
        setNote({ type: "", text: "" });
        try {
            const response = await craftad.deleteArtisanPortfolio(token, mediaId);
            setMedia((current) => current.filter((item) => item._id !== mediaId));
            setNote({ type: response.cleanupPending ? "warning" : "success", text: response.message || "Portfolio image removed." });
        } catch (error) {
            setNote({ type: "error", text: error.message || "Unable to remove this image." });
        } finally {
            setBusy(false);
        }
    }

    return (
        <section className="rounded-3xl border border-line bg-cream p-6 shadow-card sm:p-8">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-copper">Show your work</p>
                    <h2 className="mt-1.5 font-display text-2xl font-semibold text-ink">Portfolio</h2>
                    <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-muted">Upload up to 10 photos of completed projects. Clear, real examples help customers understand the quality of your work.</p>
                </div>
                <span className="rounded-full border border-line bg-paper px-3 py-1.5 text-xs font-semibold text-muted">{media.length}/{MAX_IMAGES} images</span>
            </div>

            <form onSubmit={handleUpload} className="mt-6 grid gap-3 rounded-2xl border border-dashed border-line-strong bg-paper p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                <label className="grid gap-1.5 text-xs font-semibold text-ink">
                    Choose an image
                    <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setFile(event.target.files?.[0] || null)} disabled={!profileExists || busy || media.length >= MAX_IMAGES} className="block min-h-11 w-full rounded-xl border border-line bg-cream px-3 py-2 text-xs text-muted file:mr-3 file:rounded-full file:border-0 file:bg-subtle file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-ink" />
                </label>
                <label className="grid gap-1.5 text-xs font-semibold text-ink">
                    Caption <span className="font-normal text-muted">Optional, up to 300 characters</span>
                    <input value={caption} onChange={(event) => setCaption(event.target.value)} maxLength={300} placeholder="e.g. Kitchen cabinet installation" disabled={!profileExists || busy || media.length >= MAX_IMAGES} className="min-h-11 w-full rounded-xl border border-line bg-cream px-3.5 text-sm font-normal text-ink outline-none focus:border-copper focus:ring-2 focus:ring-copper/15" />
                </label>
                <button type="submit" disabled={!profileExists || busy || media.length >= MAX_IMAGES || !file} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-copper px-5 text-xs font-semibold text-white transition hover:bg-copper-deep disabled:cursor-not-allowed disabled:opacity-50">
                    {busy ? <LoaderCircle size={15} className="animate-spin" /> : <UploadCloud size={15} />} Upload
                </button>
                <p className="sm:col-span-3 text-[11px] text-muted">JPEG, PNG, or WebP · Maximum 5 MB per image</p>
            </form>

            {!profileExists && <p className="mt-4 rounded-xl border border-warning/25 bg-warning-soft px-4 py-3 text-xs text-warning">Save your professional profile before adding portfolio images.</p>}

            {note.text && <p role="status" className={`mt-4 text-xs font-medium ${note.type === "error" ? "text-danger" : note.type === "warning" ? "text-warning" : "text-success"}`}>{note.text}</p>}

            {loading ? (
                <div className="mt-6 flex items-center gap-2 text-sm text-muted"><LoaderCircle size={16} className="animate-spin" /> Loading portfolio…</div>
            ) : media.length ? (
                <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {media.map((item) => (
                        <article key={item._id} className="group overflow-hidden rounded-2xl border border-line bg-paper">
                            <div className="relative">
                                <img src={item.url} alt={item.caption || "Portfolio project"} loading="lazy" className="aspect-[4/3] w-full object-cover" />
                                <button type="button" onClick={() => handleDelete(item._id)} disabled={busy} aria-label="Delete portfolio image" title="Delete image" className="absolute right-2 top-2 inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/30 bg-black/60 text-white opacity-100 transition hover:bg-danger disabled:opacity-50 sm:opacity-0 sm:group-hover:opacity-100"><Trash2 size={15} /></button>
                            </div>
                            <div className="flex items-center justify-between gap-2 p-3">
                                <p className="line-clamp-2 text-xs text-muted">{item.caption || "Portfolio project"}</p>
                                <ImagePlus size={15} className="shrink-0 text-muted" />
                            </div>
                        </article>
                    ))}
                </div>
            ) : (
                <div className="mt-6 rounded-2xl border border-dashed border-line bg-paper px-5 py-9 text-center">
                    <ImagePlus size={24} className="mx-auto text-muted" />
                    <p className="mt-3 text-sm font-semibold text-ink">Your portfolio is empty</p>
                    <p className="mt-1 text-xs text-muted">Add a few photos of your best work to help customers choose you.</p>
                </div>
            )}
        </section>
    );
}
