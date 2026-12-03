import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, CircleCheck, BadgeCheck, BriefcaseBusiness, MapPin, Star, X, ChevronLeft, ChevronRight } from "lucide-react";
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

function ArtisanAvatar({ name, photoUrl, onPhotoClick }) {
    const [failed, setFailed] = useState(false);

    return (
        <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-white/30 bg-white/10 text-2xl font-semibold text-white shadow-lg sm:h-28 sm:w-28">
            {photoUrl && !failed ? (
                <button
                    type="button"
                    onClick={onPhotoClick}
                    aria-label={`Enlarge ${name}'s profile photo`}
                    className="h-full w-full cursor-zoom-in"
                >
                    <img
                        src={photoUrl}
                        alt={`${name}'s profile`}
                        onError={() => setFailed(true)}
                        className="h-full w-full object-cover"
                    />
                </button>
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
function getPublicServiceLocations(artisan) {
    if (
        Array.isArray(artisan?.serviceLocations) &&
        artisan.serviceLocations.length > 0
    ) {
        return artisan.serviceLocations.filter(
            (location) => location.area?.trim()
        );
    }

    return (artisan?.serviceAreas || [])
        .filter((area) => typeof area === "string" && area.trim())
        .map((area) => ({
            area,
            radiusKm: artisan.serviceRadiusKm || 10,
        }));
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
    const [activeTab, setActiveTab] = useState("about");
    const [activeImageViewer, setActiveImageViewer] = useState(null);

    const activeImage =
        activeImageViewer?.images?.[activeImageViewer.index] || null;

    const changeViewerImage = (direction) => {
        setActiveImageViewer((current) => {
            if (!current?.images?.length) return current;

            const total = current.images.length;

            return {
                ...current,
                index: (current.index + direction + total) % total,
            };
        });
    };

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
    useEffect(() => {
        if (!activeImageViewer) return;

        const handleKeyDown = (event) => {
            if (event.key === "Escape") {
                setActiveImageViewer(null);
            }

            if (event.key === "ArrowRight") {
                changeViewerImage(1);
            }

            if (event.key === "ArrowLeft") {
                changeViewerImage(-1);
            }
        };

        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        window.addEventListener("keydown", handleKeyDown);

        return () => {
            window.removeEventListener("keydown", handleKeyDown);
            document.body.style.overflow = previousOverflow;
        };
    }, [activeImageViewer]);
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

                    <div className="relative bg-white">
                        {/* Cover image */}
                        <div className="relative h-40 overflow-hidden bg-gradient-to-r from-[#243D32] to-[#42634E] sm:h-52">
                            {artisan.coverPhoto?.url && (
                                <img
                                    src={artisan.coverPhoto.url}
                                    alt=""
                                    aria-hidden="true"
                                    className="h-full w-full object-cover"
                                />
                            )}
                            <div className="absolute inset-0 bg-gradient-to-t from-black/45 to-transparent" />
                        </div>

                        {/* Artisan identity */}
                        <div className="relative px-5 pb-6 sm:px-8">
                            <div className="-mt-14 flex flex-col gap-4 sm:-mt-16 sm:flex-row sm:items-end sm:justify-between">
                                <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-end">
                                    <div className="rounded-full border-4 border-white bg-white shadow-lg">
                                        <ArtisanAvatar
                                            name={artisan.displayName}
                                            photoUrl={artisan.profilePhoto?.url}
                                            onPhotoClick={() =>
                                                setActiveImageViewer({
                                                    images: [
                                                        {
                                                            url: artisan.profilePhoto.url,
                                                            alt: `${artisan.displayName}'s profile photo`,
                                                        },
                                                    ],
                                                    index: 0,
                                                })
                                            }
                                        />
                                    </div>

                                    <div className="min-w-0 pb-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <h1 className="font-display text-2xl font-bold tracking-tight text-[#1F3A2C] sm:text-3xl">
                                                {artisan.displayName}
                                            </h1>
                                            {artisan.isIdentityVerified && (
                                                <CircleCheck
                                                    size={21}
                                                    strokeWidth={2.5}
                                                    className="shrink-0 text-[#1877F2]"
                                                    aria-label="Identity verified"
                                                    title="Identity verified"
                                                />
                                            )}
                                        </div>

                                        <p className="mt-1 text-sm font-medium text-muted">
                                            {(artisan.skills || []).slice(0, 2).join(" & ") ||
                                                "Professional Artisan"}
                                        </p>

                                        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                        <span className="inline-flex items-center gap-1 font-semibold text-ink">
                            <Star size={15} className="fill-warning text-warning" />
                            {Number(artisan.ratingAverage || 0).toFixed(1)}
                        </span>

                                            <span className="text-muted">
                            ({artisan.totalReviews || 0} reviews)
                        </span>

                                            <span className="hidden text-muted sm:inline">·</span>

                                            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F9E8D9] px-3 py-1 text-xs font-semibold text-[#98501F]">
                            <BriefcaseBusiness size={14} />
                                                {artisan.totalJobsCompleted || 0} confirmed jobs
                        </span>
                                        </div>
                                    </div>
                                </div>

                                <div className="flex flex-wrap gap-2 pb-1">
                <span className="inline-flex items-center rounded-full bg-[#F8EAD5] px-3 py-2 text-xs font-semibold text-[#80531E]">
                    {getTierLabel(artisan.tier)}
                </span>
                                </div>
                            </div>

                            {artisan.bio && (
                                <p className="mt-6 max-w-3xl whitespace-pre-line text-sm leading-7 text-muted">
                                    {artisan.bio}
                                </p>
                            )}

                            <div className="mt-4 flex flex-wrap gap-2">
                                {(artisan.skills || []).slice(0, 5).map((skill) => (
                                    <span
                                        key={skill}
                                        className="rounded-full border border-line bg-paper px-3 py-1.5 text-xs font-medium text-ink"
                                    >
                    {skill}
                </span>
                                ))}
                            </div>
                        </div>
                    </div>


                    <nav
                        aria-label="Artisan profile sections"
                        className="border-y border-line bg-white px-5 sm:px-8"
                    >
                        <div className="flex gap-7 overflow-x-auto">
                            {[
                                { label: "About", value: "about" },
                                { label: "Services", value: "services" },
                                { label: "Portfolio", value: "portfolio" },
                                { label: "Work Gallery", value: "work-gallery" },
                                { label: "Reviews", value: "reviews" },
                            ].map((item) => (
                                <button
                                    key={item.value}
                                    type="button"
                                    onClick={() => setActiveTab(item.value)}
                                    aria-pressed={activeTab === item.value}
                                    className={`shrink-0 border-b-2 py-4 text-sm font-semibold transition ${
                                        activeTab === item.value
                                            ? "border-copper text-copper"
                                            : "border-transparent text-muted hover:text-copper"
                                    }`}
                                >
                                    {item.label}
                                </button>
                            ))}
                        </div>
                    </nav>

                    <div className="grid gap-8 p-6 sm:p-9 lg:grid-cols-[1fr_280px]">
                        <div className="space-y-8">
                            <section hidden={activeTab !== "about"}>
                                <h2 className="text-lg font-semibold">About</h2>
                                <p className="mt-2 whitespace-pre-line text-sm leading-7 text-muted">{artisan.bio || "This artisan has not added a professional summary yet."}</p>
                            </section>
                            <section hidden={activeTab !== "services"}>
                                <h2 className="text-lg font-semibold">Skills & services</h2>
                                <div className="mt-3 flex flex-wrap gap-2">{(artisan.skills || []).map((skill) => <span key={skill} className="rounded-full border border-line bg-paper px-3.5 py-2 text-xs font-medium">{skill}</span>)}</div>
                            </section>

                            <section hidden={activeTab !== "portfolio"}>
                                <div className="flex items-end justify-between gap-3">
                                    <div>
                                        <h2 className="font-display text-xl font-semibold text-ink">
                                            Portfolio
                                        </h2>
                                        <p className="mt-1 text-sm text-muted">
                                            Selected projects and examples from this artisan.
                                        </p>
                                    </div>

                                    <span className="shrink-0 text-xs font-medium text-muted">
            {artisan.portfolio?.length || 0} projects
        </span>
                                </div>

                                {artisan.portfolio?.length ? (
                                    <div className="mt-5 grid gap-4 sm:grid-cols-2">
                                        {artisan.portfolio.map((media, index) => (
                                            <figure
                                                key={media.id}
                                                className="group overflow-hidden rounded-2xl border border-line bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-card"
                                            >
                                                <div className="overflow-hidden bg-subtle">
                                                    <button
                                                        type="button"
                                                        disabled={!media.url}
                                                        onClick={() => {
                                                            const images = artisan.portfolio
                                                                .filter((item) => item.url)
                                                                .map((item, imageIndex) => ({
                                                                    id: item.id,
                                                                    url: item.url,
                                                                    alt:
                                                                        item.caption ||
                                                                        `${artisan.displayName}'s portfolio image ${imageIndex + 1}`,
                                                                }));

                                                            const selectedIndex = images.findIndex(
                                                                (item) => item.id === media.id
                                                            );

                                                            if (selectedIndex !== -1) {
                                                                setActiveImageViewer({
                                                                    images,
                                                                    index: selectedIndex,
                                                                });
                                                            }
                                                        }}
                                                        aria-label={`Enlarge ${media.caption || `portfolio image ${index + 1}`}`}
                                                        className="block w-full cursor-zoom-in disabled:cursor-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-copper"
                                                    >
                                                        <PortfolioImage
                                                            src={media.url}
                                                            alt={
                                                                media.caption ||
                                                                `${artisan.displayName}'s portfolio work`
                                                            }
                                                            className="aspect-[4/3] w-full object-cover transition duration-500 group-hover:scale-105"
                                                        />
                                                    </button>
                                                </div>

                                                <figcaption className="p-4">
                                                    <p className="text-sm font-semibold text-ink">
                                                        {media.caption || `Project ${index + 1}`}
                                                    </p>
                                                    <p className="mt-1 text-xs text-muted">
                                                        Artisan portfolio
                                                    </p>
                                                </figcaption>
                                            </figure>
                                        ))}
                                    </div>
                                ) : (
                                    <p className="mt-3 rounded-2xl border border-dashed border-line bg-paper p-5 text-sm text-muted">
                                        No portfolio images have been shared yet.
                                    </p>
                                )}
                            </section>
                            <section hidden={activeTab !== "work-gallery"}>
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
                                                    className="group overflow-hidden rounded-2xl border border-line bg-white shadow-sm transition hover:shadow-card"
                                                >
                                                    {showcase.images?.length > 0 && (
                                                        <div className="grid grid-cols-2 gap-1 overflow-hidden bg-subtle">
                                                            {showcase.images.map((image, index) => (
                                                                <button
                                                                    key={`${showcase.id}-${index}`}
                                                                    type="button"
                                                                    onClick={() => {
                                                                        const images = showcase.images
                                                                            .map((item, originalIndex) => ({
                                                                                item,
                                                                                originalIndex,
                                                                            }))
                                                                            .filter(({ item }) => item.url)
                                                                            .map(({ item, originalIndex }) => ({
                                                                                url: item.url,
                                                                                alt: `Verified project image ${originalIndex + 1}`,
                                                                                originalIndex,
                                                                            }));

                                                                        const selectedIndex = images.findIndex(
                                                                            (item) => item.originalIndex === index
                                                                        );

                                                                        if (selectedIndex !== -1) {
                                                                            setActiveImageViewer({
                                                                                images,
                                                                                index: selectedIndex,
                                                                            });
                                                                        }
                                                                    }}
                                                                    aria-label={`Enlarge verified work image ${index + 1}`}
                                                                    className="group/image block w-full cursor-zoom-in overflow-hidden bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-copper"
                                                                >
                                                                    <PortfolioImage
                                                                        src={image.url}
                                                                        alt={`Verified project image ${index + 1}`}
                                                                        className="aspect-[4/3] w-full object-cover transition duration-300 group-hover/image:scale-105"
                                                                    />
                                                                </button>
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

                            <section hidden={activeTab !== "reviews"}>
                                <div className="flex flex-wrap items-end justify-between gap-3">
                                    <div>
                                        <h2 className="font-display text-xl font-semibold text-ink">
                                            Customer reviews
                                        </h2>
                                        <p className="mt-1 text-sm text-muted">
                                            Feedback from customers who have worked with this artisan.
                                        </p>
                                    </div>

                                    <span className="text-xs font-medium text-muted">
            {artisan.totalReviews || 0} reviews
        </span>
                                </div>

                                {artisan.reviews?.length ? (
                                    <div className="mt-5 space-y-3">
                                        {artisan.reviews.map((review) => (
                                            <article
                                                key={review.id}
                                                className="rounded-2xl border border-line bg-white p-5 transition hover:shadow-sm"
                                            >
                                                <div className="flex items-start justify-between gap-3">
                                                    <div className="min-w-0">
                                                        <p className="text-sm font-semibold text-ink">
                                                            {review.reviewer || "Customer"}
                                                        </p>
                                                        <p className="mt-1 text-xs text-muted">
                                                            {formatDate(review.createdAt)}
                                                        </p>
                                                    </div>

                                                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#FFF5E5] px-2.5 py-1.5 text-xs font-semibold text-[#94621C]">
                            <Star
                                size={13}
                                className="fill-current"
                            />
                                                        {review.rating}/5
                        </span>
                                                </div>

                                                {review.comment ? (
                                                    <p className="mt-4 whitespace-pre-line text-sm leading-7 text-muted">
                                                        {review.comment}
                                                    </p>
                                                ) : (
                                                    <p className="mt-4 text-sm italic text-muted">
                                                        No written feedback provided.
                                                    </p>
                                                )}
                                            </article>
                                        ))}
                                    </div>
                                ) : (
                                    <p className="mt-3 rounded-2xl border border-dashed border-line bg-paper p-5 text-sm text-muted">
                                        No customer reviews yet. Reviews will appear here when customers share feedback.
                                    </p>
                                )}
                            </section>
                        </div>


                        <aside className="space-y-5 lg:sticky lg:top-6 lg:self-start">

                            <div className="rounded-2xl border border-line bg-white p-5 shadow-sm">
                                <div className="flex items-center gap-2">
                                    <MapPin size={18} className="text-copper" />
                                    <h2 className="font-display text-lg font-semibold text-[#284536]">
                                        Areas served
                                    </h2>
                                </div>

                                <p className="mt-2 text-xs leading-5 text-muted">
                                    Places where this artisan is available to take jobs.
                                    These locations are service coverage, not necessarily their home address.
                                </p>

                                <div className="mt-5 space-y-2.5">
                                    {getPublicServiceLocations(artisan).length > 0 ? (
                                        getPublicServiceLocations(artisan).map((location, index) => (
                                            <div
                                                key={`${location.area}-${index}`}
                                                className="flex items-center justify-between gap-3 rounded-xl border border-line bg-cream p-3"
                                            >
                                                <div className="flex min-w-0 items-center gap-2.5">
                                                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#E8EFE9]">
                                                        <MapPin size={15} className="text-[#315A43]" />
                                                    </div>

                                                    <span className="min-w-0 break-words text-sm font-semibold text-[#284536]">
                            {location.area}
                        </span>
                                                </div>

                                                <span className="shrink-0 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-muted">
                        {location.radiusKm || 10} km
                    </span>
                                            </div>
                                        ))
                                    ) : (
                                        <p className="rounded-xl border border-dashed border-line bg-cream p-4 text-sm text-muted">
                                            This artisan has not added any service areas yet.
                                        </p>
                                    )}
                                </div>

                                <p className="mt-4 text-[11px] leading-5 text-muted">
                                    Confirm travel availability with the artisan before a job is accepted.
                                </p>
                            </div>

                            <div className="rounded-2xl border border-line bg-[#263F33] p-5 text-white shadow-sm">
                                <h2 className="font-display text-lg font-semibold">
                                    Ready to discuss a job?
                                </h2>

                                <p className="mt-2 text-xs leading-6 text-white/75">
                                    {user?.role === "customer"
                                        ? "Have a project in mind? Post your job and invite artisans to discuss the work."
                                        : token
                                            ? "Return to your workspace to manage your Craftad activity."
                                            : "Create a customer account to post a job and start a conversation with artisans."}
                                </p>

                                {user?.role === "customer" ? (
                                    <Link
                                        to="/jobs/new"
                                        className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-full bg-[#D49A66] px-4 text-xs font-semibold text-white no-underline transition hover:bg-[#C18450]"
                                    >
                                        Post a job
                                    </Link>
                                ) : token ? (
                                    <Link
                                        to="/dashboard"
                                        className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-full bg-[#D49A66] px-4 text-xs font-semibold text-white no-underline transition hover:bg-[#C18450]"
                                    >
                                        Go to dashboard
                                    </Link>
                                ) : (
                                    <>
                                        <Link
                                            to="/register?role=customer"
                                            className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-full bg-[#D49A66] px-4 text-xs font-semibold text-white no-underline transition hover:bg-[#C18450]"
                                        >
                                            Get started
                                        </Link>

                                        <Link
                                            to="/login"
                                            className="mt-3 block text-center text-xs font-semibold text-white/75 no-underline transition hover:text-white"
                                        >
                                            Already have an account? Sign in
                                        </Link>
                                    </>
                                )}
                            </div>
                        </aside>

                    </div>
                </section>
            </div>
            {activeImageViewer && activeImage && (
                <div
                    className="fixed inset-0 z-[100] flex items-center justify-center bg-black/95 p-3 sm:p-6"
                    onClick={() => setActiveImageViewer(null)}
                    role="dialog"
                    aria-modal="true"
                    aria-label="Image viewer"
                >
                    <button
                        type="button"
                        onClick={() => setActiveImageViewer(null)}
                        aria-label="Close image viewer"
                        className="absolute right-4 top-4 z-20 rounded-full bg-white/10 p-3 text-white transition hover:bg-white/20"
                    >
                        <X size={24} />
                    </button>

                    {activeImageViewer.images.length > 1 && (
                        <button
                            type="button"
                            onClick={(event) => {
                                event.stopPropagation();
                                changeViewerImage(-1);
                            }}
                            aria-label="Previous image"
                            className="absolute left-2 z-20 rounded-full bg-white/10 p-3 text-white transition hover:bg-white/20 sm:left-6"
                        >
                            <ChevronLeft size={28} />
                        </button>
                    )}

                    <div
                        className="flex h-full w-full flex-col items-center justify-center gap-4"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <img
                            src={activeImage.url}
                            alt={activeImage.alt}
                            className="max-h-[82vh] max-w-full rounded-lg object-contain"
                        />

                        {activeImageViewer.images.length > 1 && (
                            <p className="text-sm text-white/80">
                                Image {activeImageViewer.index + 1} of {activeImageViewer.images.length}
                            </p>
                        )}
                    </div>

                    {activeImageViewer.images.length > 1 && (
                        <button
                            type="button"
                            onClick={(event) => {
                                event.stopPropagation();
                                changeViewerImage(1);
                            }}
                            aria-label="Next image"
                            className="absolute right-2 z-20 rounded-full bg-white/10 p-3 text-white transition hover:bg-white/20 sm:right-6"
                        >
                            <ChevronRight size={28} />
                        </button>
                    )}
                </div>
            )}        </main>
    );
}
