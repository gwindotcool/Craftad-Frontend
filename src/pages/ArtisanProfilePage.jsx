import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, BadgeCheck, BriefcaseBusiness, MapPin, Star } from "lucide-react";
import { craftad } from "../api";
import { useSession } from "../session";

function formatDate(value) {
    if (!value) return "";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" });
}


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
        <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-white/30 bg-white/10 text-2xl font-semibold text-white shadow-lg sm:h-28 sm:w-28">
            {photoUrl && !failed ? (
                <img
                    src={photoUrl}
                    alt={`${name}'s profile`}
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

export function ArtisanProfilePage() {
    const { artisanId } = useParams();
    const { token, user } = useSession();
    const backLink = token
        ? user?.role === "customer"
            ? "/dashboard#artisan-discovery-heading"
            : "/dashboard"
        : "/#artisans";
    const [artisan, setArtisan] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [retryCount, setRetryCount] = useState(0);
    const [showcases, setShowcases] = useState([]);
    const [showcasePage, setShowcasePage] = useState(1);
    const [showcasePagination, setShowcasePagination] = useState(null);
    const [showcaseLoading, setShowcaseLoading] = useState(true);
    const [showcaseError, setShowcaseError] = useState("");
    const [showcaseRetry, setShowcaseRetry] = useState(0);

    useEffect(() => {
        let active = true;

        const loadArtisan = async () => {
            setLoading(true);
            setError("");
            setArtisan(null);

            try {
                const response = await craftad.publicArtisan(artisanId);

                if (active) {
                    setArtisan(response.artisan || null);
                }
            } catch (requestError) {
                if (active) {
                    setError(
                        requestError.message ||
                        "This artisan profile could not be loaded. Please try again."
                    );
                }
            } finally {
                if (active) {
                    setLoading(false);
                }
            }
        };

        loadArtisan();

        return () => {
            active = false;
        };
    }, [artisanId, retryCount]);

    useEffect(() => {
        let active = true;

        const loadShowcases = async () => {
            setShowcaseLoading(true);
            setShowcaseError("");

            try {
                const response = await craftad.publicArtisanWorkShowcases(
                    artisanId,
                    showcasePage,
                    10
                );

                if (!active) return;

                const pagination = response.pagination || null;

                setShowcases(response.items || []);
                setShowcasePagination(pagination);

// If showcases were removed and the requested page no longer exists,
// return to the last available page.
                if (pagination && showcasePage > Math.max(1, pagination.pages)) {
                    setShowcasePage(Math.max(1, pagination.pages));
                }
            } catch (requestError) {
                if (!active) return;

                setShowcaseError(
                    requestError.message ||
                    "Unable to load this artisan's Work Gallery."
                );
            } finally {
                if (active) {
                    setShowcaseLoading(false);
                }
            }
        };

        loadShowcases();

        return () => {
            active = false;
        };
    }, [artisanId, showcasePage, showcaseRetry]);

    if (loading) {
        return <main className="mx-auto min-h-screen max-w-5xl px-4 py-16 sm:px-6"><div className="h-72 animate-pulse rounded-3xl border border-line bg-cream" /></main>;
    }

    if (error || !artisan) {
        return (
            <main className="mx-auto flex min-h-screen max-w-3xl flex-col items-center justify-center px-4 py-16 text-center">
                <h1 className="font-display text-3xl font-semibold text-ink">Profile unavailable</h1>
                <p className="mt-2 text-sm text-muted">{error || "This artisan may have made their profile private."}</p>
                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                    {error && (
                        <button
                            type="button"
                            onClick={() => setRetryCount((count) => count + 1)}
                            className="inline-flex min-h-10 items-center rounded-full border border-line bg-cream px-5 text-sm font-semibold text-ink transition hover:border-copper hover:text-copper"
                        >
                            Try again
                        </button>
                    )}

                    <Link
                        to={backLink}
                        className="inline-flex min-h-10 items-center gap-2 rounded-full bg-copper px-5 text-sm font-semibold text-white no-underline"
                    >
                        <ArrowLeft size={15} />
                        Back to artisans
                    </Link>
                </div>
            </main>
        );
    }

    return (
        <main className="min-h-screen bg-paper px-4 py-8 text-ink sm:px-6 lg:px-8">
            <div className="mx-auto max-w-5xl space-y-6">
                <Link to={backLink} className="inline-flex items-center gap-2 text-sm font-semibold text-muted no-underline transition hover:text-copper"><ArrowLeft size={16} /> Back to artisans</Link>

                <section className="overflow-hidden rounded-3xl border border-line bg-cream shadow-card">
                    <div className="bg-gradient-to-br from-[#192B23] via-[#243D32] to-[#1D3229] px-6 py-9 text-white sm:px-9">
                        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
                            <div>
                                <div className="flex flex-wrap items-center gap-2">
    <span
        title="Reputation level based on completed jobs and customer reviews"
        className="inline-flex items-center rounded-full border border-[#D6B47A]/40 bg-[#D6B47A]/15 px-3 py-1 text-xs font-semibold text-[#F1D7A8]"
    >
        {getTierLabel(artisan.tier)}
    </span>

                                    {artisan.isIdentityVerified && (
                                        <span
                                            title="This artisan's identity has been verified by Craftad"
                                            className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/30 bg-emerald-300/15 px-3 py-1 text-xs font-semibold text-emerald-100"
                                        >
            <BadgeCheck size={14} />
            Identity verified
        </span>
                                    )}
                                </div>

                                <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-center">
                                    <ArtisanAvatar
                                        name={artisan.displayName}
                                        photoUrl={artisan.profilePhoto?.url}
                                    />

                                    <div className="min-w-0">
                                        <h1 className="font-display text-3xl font-semibold sm:text-4xl">
                                            {artisan.displayName}
                                        </h1>

                                        <p className="mt-2 text-sm text-white/75">
                                            {artisan.yearsOfExperience}{" "}
                                            {artisan.yearsOfExperience === 1 ? "year" : "years"} of professional experience
                                        </p>
                                    </div>
                                </div>

                            </div>
                            <div className="grid grid-cols-2 gap-3 sm:min-w-64">
                                <div className="rounded-2xl border border-white/15 bg-white/10 p-4"><p className="flex items-center gap-1.5 text-xs text-white/75"><Star size={13} className="fill-current" /> Rating</p><p className="mt-1 text-2xl font-semibold">{Number(artisan.ratingAverage || 0).toFixed(1)}<span className="ml-1 text-xs font-normal text-white/70">/ 5</span></p><p className="mt-1 text-[11px] text-white/65">{artisan.totalReviews || 0} reviews</p></div>
                                <div className="rounded-2xl border border-white/15 bg-white/10 p-4"><p className="flex items-center gap-1.5 text-xs text-white/75"><BriefcaseBusiness size={13} /> Completed</p><p className="mt-1 text-2xl font-semibold">{artisan.totalJobsCompleted || 0}</p><p className="mt-1 text-[11px] text-white/65">Verified jobs</p></div>
                            </div>
                        </div>
                    </div>

                    <div className="grid gap-8 p-6 sm:p-9 lg:grid-cols-[1fr_280px]">
                        <div className="space-y-8">
                            <section>
                                <h2 className="text-lg font-semibold">About</h2>
                                <p className="mt-2 whitespace-pre-line text-sm leading-7 text-muted">{artisan.bio || "This artisan has not added a professional summary yet."}</p>
                            </section>
                            <section>
                                <h2 className="text-lg font-semibold">Skills & services</h2>
                                <div className="mt-3 flex flex-wrap gap-2">{(artisan.skills || []).map((skill) => <span key={skill} className="rounded-full border border-line bg-paper px-3.5 py-2 text-xs font-medium">{skill}</span>)}</div>
                            </section>
                            <section>
                                <h2 className="text-lg font-semibold">Portfolio</h2>
                                {artisan.portfolio?.length ? <div className="mt-3 grid gap-3 sm:grid-cols-2">{artisan.portfolio.map((media) => <figure key={media.id} className="overflow-hidden rounded-2xl border border-line bg-paper"><PortfolioImage
                                    src={media.url}
                                    alt={media.caption || `${artisan.displayName}'s portfolio work`}
                                    className="aspect-[4/3] w-full object-cover"
                                />{media.caption && <figcaption className="p-3 text-xs text-muted">{media.caption}</figcaption>}</figure>)}</div> : <p className="mt-2 text-sm text-muted">No portfolio images have been shared yet.</p>}
                            </section>
                            <section>
                                <div className="flex flex-wrap items-end justify-between gap-3">
                                    <div>
                                        <h2 className="text-lg font-semibold">Verified Work Gallery</h2>
                                        <p className="mt-1 text-xs text-muted">
                                            Completed jobs shared with customer approval.
                                        </p>
                                    </div>

                                    <div className="flex items-center gap-3">
                                        {showcasePagination?.total > 0 && (
                                            <span className="text-xs font-medium text-muted">
            {showcasePagination.total} verified projects
        </span>
                                        )}

                                        <button
                                            type="button"
                                            onClick={() => setShowcaseRetry((value) => value + 1)}
                                            disabled={showcaseLoading}
                                            className="rounded-full border border-line px-3 py-2 text-xs font-semibold text-ink transition hover:border-copper disabled:cursor-not-allowed disabled:opacity-40"
                                        >
                                            {showcaseLoading ? "Refreshing..." : "Refresh gallery"}
                                        </button>
                                    </div>
                                </div>

                                {showcaseLoading ? (
                                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                                        {[1, 2].map((item) => (
                                            <div
                                                key={item}
                                                className="aspect-[4/3] animate-pulse rounded-2xl border border-line bg-subtle"
                                            />
                                        ))}
                                    </div>
                                ) : showcaseError ? (
                                    <div className="mt-4 rounded-2xl border border-danger/20 bg-danger-soft p-4">
                                        <p className="text-sm text-danger">{showcaseError}</p>

                                        <button
                                            type="button"
                                            onClick={() => setShowcaseRetry((value) => value + 1)}
                                            className="mt-3 text-xs font-semibold text-danger underline"
                                        >
                                            Try again
                                        </button>
                                    </div>
                                ) : showcases.length > 0 ? (
                                    <>
                                        <div className="mt-4 grid gap-4 sm:grid-cols-2">
                                            {showcases.map((showcase) => (
                                                <article
                                                    key={showcase.id}
                                                    className="overflow-hidden rounded-2xl border border-line bg-paper"
                                                >
                                                    {showcase.images?.length > 0 && (
                                                        <div className="grid grid-cols-2 gap-1 bg-subtle">
                                                            {showcase.images.slice(0, 4).map((image, index) => (
                                                                <PortfolioImage
                                                                    key={`${showcase.id}-${index}`}
                                                                    src={image.url}
                                                                    alt={`Verified project image ${index + 1}`}
                                                                    className="aspect-[4/3] w-full object-cover"
                                                                />
                                                            ))}
                                                        </div>
                                                    )}

                                                    <div className="p-4">
                                                        <p className="whitespace-pre-line text-sm leading-6 text-ink">
                                                            {showcase.description}
                                                        </p>

                                                        <p className="mt-3 text-[11px] text-muted">
                                                            Shared {formatDate(showcase.publishedAt)}
                                                        </p>
                                                    </div>
                                                </article>
                                            ))}
                                        </div>

                                        {showcasePagination?.pages > 1 && (
                                            <div className="mt-5 flex items-center justify-between gap-3">
                                                <button
                                                    type="button"
                                                    disabled={showcasePage <= 1 || showcaseLoading}
                                                    onClick={() => setShowcasePage((page) => Math.max(1, page - 1))}
                                                    className="rounded-full border border-line px-4 py-2 text-xs font-semibold text-ink transition hover:border-copper disabled:cursor-not-allowed disabled:opacity-40"
                                                >
                                                    Previous
                                                </button>

                                                <span className="text-xs text-muted">
                        Page {showcasePagination.page} of {showcasePagination.pages}
                    </span>

                                                <button
                                                    type="button"
                                                    disabled={
                                                        showcasePage >= showcasePagination.pages ||
                                                        showcaseLoading
                                                    }
                                                    onClick={() => setShowcasePage((page) => page + 1)}
                                                    className="rounded-full border border-line px-4 py-2 text-xs font-semibold text-ink transition hover:border-copper disabled:cursor-not-allowed disabled:opacity-40"
                                                >
                                                    Next
                                                </button>
                                            </div>
                                        )}
                                    </>
                                ) : (
                                    <p className="mt-3 rounded-2xl border border-dashed border-line bg-paper p-5 text-sm text-muted">
                                        No verified work has been shared publicly yet.
                                    </p>
                                )}
                            </section>
                            <section>
                                <h2 className="text-lg font-semibold">Customer reviews</h2>
                                {artisan.reviews?.length ? <div className="mt-3 space-y-3">{artisan.reviews.map((review) => <article key={review.id} className="rounded-2xl border border-line bg-paper p-4"><div className="flex items-center justify-between gap-3"><span className="text-sm font-semibold">{review.reviewer || "Customer"}</span><span className="inline-flex items-center gap-1 text-xs font-semibold"><Star size={13} className="fill-current text-warning" /> {review.rating}/5</span></div>{review.comment && <p className="mt-2 text-sm leading-relaxed text-muted">{review.comment}</p>}<p className="mt-2 text-[11px] text-muted">{formatDate(review.createdAt)}</p></article>)}</div> : <p className="mt-2 text-sm text-muted">No customer reviews yet.</p>}
                            </section>
                        </div>

                        <aside className="space-y-4">
                            <div className="rounded-2xl border border-line bg-paper p-5">
                                <h2 className="text-sm font-semibold">Service coverage</h2>

                            <div className="mt-3 space-y-3">
                                {(
                                    Array.isArray(artisan.serviceLocations) &&
                                    artisan.serviceLocations.length > 0
                                        ? artisan.serviceLocations
                                        : (artisan.serviceAreas || []).map((area) => ({
                                            area,
                                            radiusKm: artisan.serviceRadiusKm || 10,
                                        }))
                                ).length > 0 ? (
                                    (
                                        Array.isArray(artisan.serviceLocations) &&
                                        artisan.serviceLocations.length > 0
                                            ? artisan.serviceLocations
                                            : (artisan.serviceAreas || []).map((area) => ({
                                                area,
                                                radiusKm: artisan.serviceRadiusKm || 10,
                                            }))
                                    ).map((location, index) => (
                                        <div
                                            key={`${location.area}-${index}`}
                                            className="flex items-start justify-between gap-3"
                                        >
                    <span className="flex min-w-0 items-start gap-2 text-sm text-muted">
                        <MapPin size={15} className="mt-0.5 shrink-0" />
                        <span>{location.area}</span>
                    </span>

                                            <span className="shrink-0 rounded-full bg-subtle px-2.5 py-1 text-[11px] font-medium text-ink">
                        {location.radiusKm} km radius
                    </span>
                                        </div>
                                    ))
                                ) : (
                                    <p className="text-sm text-muted">
                                        Service area not specified.
                                    </p>
                                )}
                            </div>
                        </div>

                        <div className="rounded-2xl border border-line bg-paper p-5">
                                <h2 className="text-sm font-semibold">Ready to discuss a job?</h2>
                                <p className="mt-2 text-xs leading-relaxed text-muted">{user?.role === "customer" ? "Ready to hire? Post your job and invite artisans to discuss the work." : token ? "You can return to your workspace to manage your Craftad activity." : "Create a customer account to post your job and start a conversation with artisans."}</p>
                                {user?.role === "customer" ? (
                                    <Link to="/jobs/new" className="mt-4 inline-flex min-h-10 w-full items-center justify-center rounded-full bg-copper px-4 text-xs font-semibold text-white no-underline transition hover:bg-copper-deep">Post a job</Link>
                                ) : token ? (
                                    <Link to="/dashboard" className="mt-4 inline-flex min-h-10 w-full items-center justify-center rounded-full bg-copper px-4 text-xs font-semibold text-white no-underline transition hover:bg-copper-deep">Go to dashboard</Link>
                                ) : (
                                    <>
                                        <Link to="/register?role=customer" className="mt-4 inline-flex min-h-10 w-full items-center justify-center rounded-full bg-copper px-4 text-xs font-semibold text-white no-underline transition hover:bg-copper-deep">Get started</Link>
                                        <Link to="/login" className="mt-3 block text-center text-xs font-semibold text-muted no-underline hover:text-copper">Already have an account? Sign in</Link>
                                    </>
                                )}
                            </div>
                        </aside>
                    </div>
                </section>
            </div>
        </main>
    );
}
