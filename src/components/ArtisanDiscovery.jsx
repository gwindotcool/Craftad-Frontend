import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ArrowRight, BadgeCheck, BriefcaseBusiness, MapPin, Search, Star } from "lucide-react";
import { craftad } from "../api";


function initials(name = "Craftad artisan") {
    return name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase())
        .join("");
}

function ArtisanAvatar({ name, photoUrl }) {
    const [failed, setFailed] = useState(false);

    return (
        <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-copper/20 bg-subtle text-lg font-semibold text-copper">
            {photoUrl && !failed ? (
                <img
                    src={photoUrl}
                    alt={`${name}'s profile`}
                    loading="lazy"
                    onError={() => setFailed(true)}
                    className="h-full w-full object-cover"
                />
            ) : (
                initials(name)
            )}
        </div>
    );
}

function getTierLabel(tier) {
    const tierLabels = {
        starter: "Rising Artisan",
        developing_professional: "Developing Professional",
        professional: "Expert Artisan",
        elite: "Elite Artisan",
    };

    return tierLabels[tier] || "Rising Artisan";
}

function PortfolioImage({ src, alt, className = "" }) {
    const [failed, setFailed] = useState(false);

    if (failed || !src) {
        return (
            <div
                role="img"
                aria-label={`${alt}. Image unavailable.`}
                className={`${className} flex items-center justify-center bg-subtle px-3 text-center text-xs text-muted`}
            >
                Image unavailable
            </div>
        );
    }

    return (
        <img
            src={src}
            alt={alt}
            loading="lazy"
            onError={() => setFailed(true)}
            className={className}
        />
    );
}

function ArtisanCard({ artisan }) {
    return (
        <article className="flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-cream shadow-card transition-all hover:-translate-y-0.5 hover:border-line-strong hover:shadow-raised">
            <div className="grid grid-cols-3 gap-1 bg-subtle p-1">
                {artisan.portfolio?.length ? (
                    artisan.portfolio.slice(0, 3).map((media) => (
                        <PortfolioImage
                            key={media.id || media.url}
                            src={media.url}
                            alt={media.caption || `${artisan.displayName}'s work`}
                            className="aspect-[4/3] w-full rounded-lg object-cover"
                        />
                    ))
                ) : (
                    <div className="col-span-3 flex aspect-[4/3] items-center justify-center bg-gradient-to-br from-pine/15 to-copper/10">
                        <span className="flex h-16 w-16 items-center justify-center rounded-full border border-line bg-cream text-xl font-semibold text-copper">
                            {initials(artisan.displayName)}
                        </span>
                    </div>
                )}
                {artisan.portfolio?.length === 1 && <div className="aspect-[4/3] rounded-lg bg-paper" />}
                {artisan.portfolio?.length === 2 && <div className="aspect-[4/3] rounded-lg bg-paper" />}
            </div>


            <div className="flex flex-1 flex-col p-5">
                <div className="flex items-center gap-3">
                    <ArtisanAvatar
                        name={artisan.displayName}
                        photoUrl={artisan.profilePhoto?.url}
                    />

                    <div className="min-w-0">
                        <h3 className="truncate text-base font-semibold text-ink">
                            {artisan.displayName}
                        </h3>

                        <p className="mt-1 text-xs text-muted">
                            {artisan.yearsOfExperience}{" "}
                            {artisan.yearsOfExperience === 1 ? "year" : "years"} experience
                        </p>
                    </div>
                </div>


                <div className="mt-2 flex flex-wrap gap-1.5">
        <span
            title="Reputation level based on completed jobs and customer reviews"
            className="inline-flex items-center rounded-full border border-copper/25 bg-copper/10 px-2.5 py-1 text-[10px] font-semibold text-copper"
        >
            {getTierLabel(artisan.tier)}
        </span>

                    {artisan.isIdentityVerified && (
                        <span
                            title="This artisan's identity has been verified by Craftad"
                            className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2.5 py-1 text-[10px] font-semibold text-success"
                        >
                <BadgeCheck size={13} />
                Identity verified
            </span>
                    )}
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                    {(artisan.skills || []).slice(0, 4).map((skill) => (
                        <span key={skill} className="rounded-full border border-line bg-paper px-2.5 py-1 text-[10px] font-medium text-muted">{skill}</span>
                    ))}
                    {(artisan.skills || []).length > 4 && (
                        <span className="rounded-full bg-subtle px-2.5 py-1 text-[10px] font-medium text-muted">+{artisan.skills.length - 4}</span>
                    )}
                </div>

                {artisan.bio && <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-muted">{artisan.bio}</p>}

                <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted">
                    <span className="inline-flex items-center gap-1"><Star size={13} className="fill-current text-warning" /> {Number(artisan.ratingAverage || 0).toFixed(1)} ({artisan.totalReviews || 0})</span>
                    <span className="inline-flex items-center gap-1"><BriefcaseBusiness size={13} /> {artisan.totalJobsCompleted || 0} verified jobs</span>
                </div>

                {!!artisan.serviceAreas?.length && (
                    <p className="mt-3 flex items-start gap-1.5 text-xs text-muted">
                        <MapPin size={13} className="mt-0.5 shrink-0" />
                        <span className="line-clamp-1">{artisan.serviceAreas.join(", ")}</span>
                    </p>
                )}

                <Link to={`/artisans/${artisan.artisanId}`} className="mt-5 inline-flex min-h-10 items-center justify-center gap-2 rounded-full border border-line bg-paper px-4 text-xs font-semibold text-ink no-underline transition hover:border-copper hover:text-copper">
                    View profile <ArrowRight size={14} />
                </Link>
            </div>
        </article>
    );
}

export function ArtisanDiscovery({ compact = false }) {
    const [skillInput, setSkillInput] = useState("");
    const [areaInput, setAreaInput] = useState("");
    const [filters, setFilters] = useState({ skill: "", area: "" });
    const [page, setPage] = useState(1);
    const [result, setResult] = useState({ artisans: [], pagination: { page: 1, total: 0, totalPages: 0 } });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [retryCount, setRetryCount] = useState(0);

    useEffect(() => {
        let cancelled = false;

        async function fetchArtisans() {
            setLoading(true);
            setError("");

            const params = new URLSearchParams({
                page: String(page),
                limit: compact ? "6" : "9",
            });

            if (filters.skill) params.set("skill", filters.skill);
            if (filters.area) params.set("area", filters.area);

            try {
                const response = await craftad.publicArtisans(params.toString());

                if (cancelled) return;

                setResult({
                    artisans: Array.isArray(response.artisans)
                        ? response.artisans
                        : [],
                    pagination: response.pagination || {
                        page,
                        total: 0,
                        totalPages: 0,
                    },
                });
            } catch (requestError) {
                if (cancelled) return;

                setError(
                    requestError.message ||
                    "We couldn't load artisans right now."
                );

                setResult({
                    artisans: [],
                    pagination: { page, total: 0, totalPages: 0 },
                });
            } finally {
                if (!cancelled) setLoading(false);
            }
        }

        fetchArtisans();

        return () => {
            cancelled = true;
        };
    }, [compact, filters, page, retryCount]);

    function handleSearch(event) {
        event.preventDefault();
        setPage(1);
        setFilters({ skill: skillInput.trim(), area: areaInput.trim() });
    }

    function clearSearch() {
        setSkillInput("");
        setAreaInput("");
        setFilters({ skill: "", area: "" });
        setPage(1);
    }

    const totalPages = result.pagination.totalPages || 1;

    return (
        <section className="space-y-6" aria-labelledby="artisan-discovery-heading">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-copper">Find skilled professionals</p>
                    <h2 id="artisan-discovery-heading" className="mt-1.5 font-display text-2xl font-semibold text-ink sm:text-3xl">Meet artisans you can trust</h2>
                    <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">Explore public profiles, compare experience and past work, then contact the right professional for your job.</p>
                </div>
                {compact && <span className="text-xs text-muted">{result.pagination.total || 0} public profiles</span>}
            </div>

            <form onSubmit={handleSearch} className="grid gap-3 rounded-2xl border border-line bg-cream p-4 shadow-card sm:grid-cols-[1fr_1fr_auto_auto] sm:items-end">
                <label className="grid gap-1.5 text-xs font-semibold text-ink">
                    Trade or skill
                    <input value={skillInput} onChange={(event) => setSkillInput(event.target.value)} placeholder="e.g. electrician, tiling" className="min-h-11 w-full rounded-xl border border-line bg-paper px-3.5 text-sm font-normal text-ink outline-none focus:border-copper focus:ring-2 focus:ring-copper/15" />
                </label>
                <label className="grid gap-1.5 text-xs font-semibold text-ink">
                    Service area
                    <input value={areaInput} onChange={(event) => setAreaInput(event.target.value)} placeholder="e.g. Ibadan, Lekki" className="min-h-11 w-full rounded-xl border border-line bg-paper px-3.5 text-sm font-normal text-ink outline-none focus:border-copper focus:ring-2 focus:ring-copper/15" />
                </label>
                <button type="submit" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-copper px-5 text-xs font-semibold text-white transition hover:bg-copper-deep"><Search size={15} /> Search</button>
                {(filters.skill || filters.area) && <button type="button" onClick={clearSearch} className="min-h-11 rounded-full px-4 text-xs font-semibold text-muted transition hover:bg-subtle hover:text-ink">Clear</button>}
            </form>

            {error && (
                <div
                    role="alert"
                    className="flex flex-col gap-3 rounded-xl border border-danger/25 bg-danger-soft px-4 py-3 text-sm text-danger sm:flex-row sm:items-center sm:justify-between"
                >
                    <p>{error}</p>

                    <button
                        type="button"
                        onClick={() => setRetryCount((current) => current + 1)}
                        className="self-start rounded-full border border-danger/30 px-4 py-2 text-xs font-semibold transition hover:bg-danger/10 sm:self-auto"
                    >
                        Retry
                    </button>
                </div>
            )}

            {loading ? (
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {Array.from({ length: compact ? 3 : 6 }).map((_, index) => <div key={index} className="h-72 animate-pulse rounded-2xl border border-line bg-cream" />)}
                </div>
            ) : error ? null : result.artisans.length ? (
                <>
                    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                        {result.artisans.map((artisan) => <ArtisanCard key={artisan.artisanId} artisan={artisan} />)}
                    </div>
                    <div className="flex flex-col items-center justify-between gap-3 border-t border-line pt-5 sm:flex-row">
                        <p className="text-xs text-muted">Showing page {result.pagination.page || page} of {Math.max(1, totalPages)} · {result.pagination.total || 0} artisans</p>
                        <div className="flex items-center gap-2">
                            <button type="button" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page <= 1} className="inline-flex min-h-9 items-center gap-1 rounded-full border border-line px-3.5 text-xs font-semibold text-ink transition hover:border-copper disabled:cursor-not-allowed disabled:opacity-40"><ArrowLeft size={13} /> Previous</button>
                            <button type="button" onClick={() => setPage((current) => Math.min(totalPages, current + 1))} disabled={page >= totalPages} className="inline-flex min-h-9 items-center gap-1 rounded-full border border-line px-3.5 text-xs font-semibold text-ink transition hover:border-copper disabled:cursor-not-allowed disabled:opacity-40">Next <ArrowRight size={13} /></button>
                        </div>
                    </div>
                </>
            ) : (
                <div className="rounded-2xl border border-dashed border-line-strong bg-cream px-6 py-12 text-center">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-subtle text-muted"><Search size={20} /></div>
                    <h3 className="mt-4 text-base font-semibold text-ink">No public artisans found</h3>
                    <p className="mx-auto mt-1 max-w-md text-sm text-muted">Try a broader trade or service area. Only artisans who have made their profiles public appear here.</p>
                    {(filters.skill || filters.area) && <button type="button" onClick={clearSearch} className="mt-4 text-xs font-semibold text-copper hover:text-copper-deep">Clear filters</button>}
                </div>
            )}
        </section>
    );
}
