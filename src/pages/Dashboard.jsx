import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
    ArrowRight,
    ArrowUpRight,
    BriefcaseBusiness,
    CheckCircle2,
    Eye,
    EyeOff,
    MapPin,
    Plus,
    RefreshCw,
    UserCheck,
    Wallet,
    BadgeCheck,
    Camera,
    Pencil,
    X,
    Bell,
    LayoutDashboard,
    MessageCircle,
    UserRound,
    ShieldCheck,
    CircleCheck
} from "lucide-react";

import { craftad, listOf } from "../api";
import { useSession } from "../session";
import { ArtisanDiscovery } from "../components/ArtisanDiscovery";
import { ArtisanPortfolioManager } from "../components/ArtisanPortfolioManager";
import { ArtisanVerifiedWork } from "../components/ArtisanVerifiedWork";
import { CustomerWorkApprovals } from "../components/CustomerWorkApprovals";
import { ProfessionalTierBadge } from "../components/ProfessionalTierBadge";

const ACTIVE_JOB_STATUSES = ["open", "assigned", "in_progress"];
const COMPLETED_JOB_STATUSES = ["completed", "customer_confirmed"];

function formatNaira(amount) {
    const value = Number(amount);
    if (!Number.isFinite(value)) return "—";
    return `₦${value.toLocaleString("en-NG", {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
    })}`;
}


function getJobPriceInfo(job, isArtisan) {
    const agreed = Number(job.agreedPrice);
    const budget = Number(job.budget);

    const validBudget = Number.isFinite(budget) && budget > 0;

    // An agreed price always takes priority.
    if (Number.isFinite(agreed) && agreed > 0) {
        return {
            label: "Agreed price",
            value: formatNaira(agreed),
            detail: "",
            secondary: validBudget
                ? `Original budget: ${formatNaira(budget)}`
                : "",
        };
    }

    let latestOffer = null;

    if (isArtisan) {
        // Artisans must only see their own application's offer.
        const offer = job.myApplication?.currentOffer;

        if (offer?.status === "pending") {
            latestOffer = offer;
        }
    } else {
        // Customers can see offers across their own applications.
        const pendingOffers = (job.applications || [])
            .map((application) => application.currentOffer)
            .filter(
                (offer) =>
                    offer &&
                    typeof offer === "object" &&
                    offer.status === "pending" &&
                    Number(offer.amount) > 0
            );

        pendingOffers.sort(
            (a, b) =>
                new Date(b.createdAt || 0).getTime() -
                new Date(a.createdAt || 0).getTime()
        );

        latestOffer = pendingOffers[0] || null;
    }

    if (latestOffer && Number(latestOffer.amount) > 0) {
        const proposerName = latestOffer.proposedBy?.fullName;

        return {
            label: isArtisan ? "Latest offer on your application" : "Latest offer",
            value: formatNaira(latestOffer.amount),
            detail: proposerName
                ? `Proposed by ${proposerName}`
                : "Pending negotiation",
            secondary: validBudget
                ? `Customer budget: ${formatNaira(budget)}`
                : "",
        };
    }

    if (validBudget) {
        return {
            label: "Customer budget",
            value: formatNaira(budget),
            detail: "",
            secondary: "",
        };
    }

    return {
        label: "Budget",
        value: "Open budget",
        detail: "",
        secondary: "",
    };
}


function getStatusBadgeStyle(status) {
    switch (status) {
        case "completed":
        case "customer_confirmed":
        case "paid":
            return "bg-success-soft text-success";
        case "in_progress":
        case "assigned":
            return "bg-warning-soft text-warning";
        case "disputed":
        case "cancelled":
            return "bg-danger-soft text-danger";
        default:
            return "bg-copper/12 text-copper";
    }
}
function getCurrentCoordinates() {
    return new Promise((resolve, reject) => {
        if (!navigator.geolocation) {
            reject(
                new Error(
                    "Your browser does not support location services."
                )
            );
            return;
        }

        navigator.geolocation.getCurrentPosition(
            (position) => {
                resolve([
                    position.coords.longitude,
                    position.coords.latitude,
                ]);
            },
            (error) => {
                const messages = {
                    1: "Location permission was denied. Allow location access in your browser settings and try again.",
                    2: "Your location could not be determined. Please try again.",
                    3: "Location request timed out. Please try again.",
                };

                reject(
                    new Error(
                        messages[error.code] ||
                        "Unable to obtain your location."
                    )
                );
            },
            {
                enableHighAccuracy: true,
                timeout: 15000,
                maximumAge: 60000,
            }
        );
    });
}
function getProfileServiceLocations(profile) {
    if (
        Array.isArray(profile?.serviceLocations) &&
        profile.serviceLocations.length > 0
    ) {
        return profile.serviceLocations.map((item) => ({
            area: item.area || "",
            radiusKm: String(item.radiusKm ?? 10),
        }));
    }

    if (Array.isArray(profile?.serviceAreas) && profile.serviceAreas.length > 0) {
        return profile.serviceAreas.map((area) => ({
            area,
            radiusKm: String(profile.serviceRadiusKm ?? 10),
        }));
    }

    return [{ area: "", radiusKm: "10" }];
}

export function Dashboard() {
    const { token, user } = useSession();
    const [notificationUnreadCount, setNotificationUnreadCount] = useState(0);
    const [jobs, setJobs] = useState([]);
    const [balance, setBalance] = useState(null);
    const [note, setNote] = useState("");
    const [jobsLoading, setJobsLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const [skills, setSkills] = useState("");
    const [years, setYears] = useState("1");
    const [bio, setBio] = useState("");
    const [serviceLocations, setServiceLocations] = useState([
        { area: "", radiusKm: "10" },
    ]);
    const [isPublic, setIsPublic] = useState(false);
    const [verification, setVerification] = useState({ status: "not_submitted", rejectionReason: null });
    const [verificationDocumentType, setVerificationDocumentType] =
        useState("nin");
    const [verificationFile, setVerificationFile] = useState(null);
    const [verificationBusy, setVerificationBusy] = useState(false);
    const [verificationNote, setVerificationNote] = useState({
        type: "",
        text: "",
    });
    const [visibilityBusy, setVisibilityBusy] = useState(false);
    const [profileNote, setProfileNote] = useState({ type: "", text: "" });
    const [profileSaving, setProfileSaving] = useState(false);
    const [profileExists, setProfileExists] = useState(false);
    const [profileLoading, setProfileLoading] = useState(true);
    const [artisanProfile, setArtisanProfile] = useState(null);
    const [profileLoadFailed, setProfileLoadFailed] = useState(false);
    const [isProfileEditing, setIsProfileEditing] = useState(true);

    const [profilePhotoFile, setProfilePhotoFile] = useState(null);
    const [profilePhotoBusy, setProfilePhotoBusy] = useState(false);
    const [profilePhotoNote, setProfilePhotoNote] = useState({type: "", text: "",});
    const [profilePhotoPreview, setProfilePhotoPreview] = useState("");
    useEffect(() => {
        if (!profilePhotoFile) {
            setProfilePhotoPreview("");
            return;
        }

        const previewUrl = URL.createObjectURL(profilePhotoFile);
        setProfilePhotoPreview(previewUrl);

        return () => URL.revokeObjectURL(previewUrl);
    }, [profilePhotoFile]);

    const [coverPhotoFile, setCoverPhotoFile] = useState(null);
    const [coverPhotoBusy, setCoverPhotoBusy] = useState(false);
    const [coverPhotoNote, setCoverPhotoNote] = useState({
        type: "",
        text: "",
    });
    const [coverPhotoPreview, setCoverPhotoPreview] = useState("");

    useEffect(() => {
        if (!coverPhotoFile) {
            setCoverPhotoPreview("");
            return;
        }
        useEffect(() => {
            if (!token) {
                setNotificationUnreadCount(0);
                return;
            }

            let active = true;

            const fetchNotificationCount = async () => {
                try {
                    const response = await craftad.notifications(token);

                    if (active) {
                        setNotificationUnreadCount(
                            Math.max(0, Number(response?.meta?.unreadCount) || 0)
                        );
                    }
                } catch {
                    // Preserve the previous count if fetching fails.
                }
            };

            fetchNotificationCount();

            const intervalId = window.setInterval(fetchNotificationCount, 30000);

            window.addEventListener(
                "craftad:notifications-updated",
                fetchNotificationCount
            );

            return () => {
                active = false;
                window.clearInterval(intervalId);
                window.removeEventListener(
                    "craftad:notifications-updated",
                    fetchNotificationCount
                );
            };
        }, [token]);

        const previewUrl = URL.createObjectURL(coverPhotoFile);
        setCoverPhotoPreview(previewUrl);

        return () => URL.revokeObjectURL(previewUrl);
    }, [coverPhotoFile]);
    const [balanceVisible, setBalanceVisible] = useState(true);
    const [activeDashboardSection, setActiveDashboardSection] =
        useState("overview");

    function updateServiceLocation(index, field, value) {
        setServiceLocations((current) =>
            current.map((location, locationIndex) =>
                locationIndex === index
                    ? { ...location, [field]: value }
                    : location
            )
        );
    }

    function addServiceLocation() {
        setServiceLocations((current) => {
            if (current.length >= 20) return current;

            return [...current, { area: "", radiusKm: "10" }];
        });
    }

    function removeServiceLocation(index) {
        setServiceLocations((current) => {
            if (current.length <= 1) {
                return [{ area: "", radiusKm: "10" }];
            }

            return current.filter((_, locationIndex) => locationIndex !== index);
        });
    }

    const isArtisan = user?.role === "artisan";

    const loadDashboard = useCallback(
        async (isManual = false) => {
            if (!token || !user) return;
            if (isManual) {
                setRefreshing(true);
            } else {
                setJobsLoading(true);
            }
            setNote("");

            const jobsRequest =
                user.role === "artisan"
                    ? craftad.openJobs(token)
                    : craftad.myJobs(token);

            const requests = [jobsRequest, craftad.wallet(token)];
            if (user.role === "artisan") {
                setProfileLoading(true);
                requests.push(craftad.artisanMe(token));
                requests.push(craftad.artisanVerification(token));
            }

            const [jobsResult, walletResult, profileResult, verificationResult] =
                await Promise.allSettled(requests);
            if (jobsResult.status === "fulfilled") {
                setJobs(listOf(jobsResult.value, ["jobs"]));
            } else {
                setJobs([]);
                setNote(
                    jobsResult.reason?.message ||
                    "Unable to load your jobs. Please try again."
                );
            }

            if (walletResult.status === "fulfilled") {
                setBalance(walletResult.value?.wallet?.balance ?? null);
            } else {
                setBalance(null);
            }

            if (user.role === "artisan") {
                if (profileResult?.status === "fulfilled") {
                    const artisanData = profileResult.value?.artisan;

                    if (artisanData) {
                        setArtisanProfile(artisanData);
                        setProfileExists(true);
                        setIsProfileEditing(false);
                        setProfileLoadFailed(false);

                        setSkills(
                            Array.isArray(artisanData.skills)
                                ? artisanData.skills.join(", ")
                                : ""
                        );

                        setYears(
                            artisanData.yearsOfExperience != null
                                ? String(artisanData.yearsOfExperience)
                                : "0"
                        );

                        setBio(artisanData.bio || "");
                        setServiceLocations(getProfileServiceLocations(artisanData));
                        setIsPublic(Boolean(artisanData.isPublic));
                    } else {
                        setArtisanProfile(null);
                        setProfileExists(false);
                        setProfileLoadFailed(true);
                    }
                } else if (profileResult?.reason?.status === 404) {
                    setArtisanProfile(null);
                    setProfileExists(false);
                    setIsProfileEditing(true);
                    setProfileLoadFailed(false);
                    setSkills("");
                    setYears("1");
                    setBio("");
                    setServiceLocations([{ area: "", radiusKm: "10" }]);
                    setIsPublic(false);
                } else {
                    setArtisanProfile(null);
                    setProfileLoadFailed(true);

                    setProfileNote({
                        type: "error",
                        text:
                            profileResult?.reason?.message ||
                            "Could not load your professional profile.",
                    });
                }

                if (verificationResult?.status === "fulfilled") {
                    setVerification(verificationResult.value?.verification || { status: "not_submitted", rejectionReason: null });
                } else {
                    setVerification({ status: "unavailable", rejectionReason: null });
                }

                setProfileLoading(false);
            }

            setJobsLoading(false);
            setRefreshing(false);
        },
        [token, user]
    );

    useEffect(() => {
        Promise.resolve().then(() => loadDashboard(false));
    }, [loadDashboard]);

    const activeJobs = isArtisan
        ? jobs.filter((job) => job.status === "open")
        : jobs.filter((job) => ACTIVE_JOB_STATUSES.includes(job.status));

    const completedJobsCount = jobs.filter((job) =>
        COMPLETED_JOB_STATUSES.includes(job.status)
    ).length;
    async function handleProfileSubmit(event) {
        event.preventDefault();

        setProfileNote({ type: "", text: "" });

        if (profileLoading) {
            setProfileNote({
                type: "error",
                text: "Please wait while your profile loads.",
            });
            return;
        }
        if (profileLoadFailed) {
            setProfileNote({
                type: "error",
                text: "We couldn't confirm your saved profile. Refresh the dashboard and try again.",
            });
            return;
        }

        setProfileSaving(true);

        try {
            const parsedSkills = skills
                .split(",")
                .map((item) => item.trim())
                .filter(Boolean);

            if (parsedSkills.length === 0) {
                throw new Error("Please enter at least one trade skill.");
            }

            const experience = Number(years);

            if (
                !Number.isInteger(experience) ||
                experience < 0 ||
                experience > 60
            ) {
                throw new Error("Enter a valid experience between 0 and 60 years.");
            }

            const parsedLocations = serviceLocations
                .map((location) => ({
                    area: location.area.trim(),
                    radiusKm: Number(location.radiusKm),
                }))
                .filter((location) => location.area);

            if (parsedLocations.length > 20) {
                throw new Error("You can add a maximum of 20 service locations.");
            }

            if (
                serviceLocations.some(
                    (location) =>
                        location.area.trim() &&
                        (
                            !Number.isFinite(Number(location.radiusKm)) ||
                            Number(location.radiusKm) < 1 ||
                            Number(location.radiusKm) > 200
                        )
                )
            ) {
                throw new Error(
                    "Each service location must have a radius between 1 and 200 kilometres."
                );
            }

            if (parsedLocations.some((location) => location.area.length > 100)) {
                throw new Error("Each service area must be no longer than 100 characters.");
            }

            const uniqueAreas = new Set(
                parsedLocations.map((location) => location.area.toLowerCase())
            );

            if (uniqueAreas.size !== parsedLocations.length) {
                throw new Error("You cannot add the same service area more than once.");
            }

            const body = {
                skills: parsedSkills,
                yearsOfExperience: experience,
                bio: bio.trim(),
                serviceLocations: parsedLocations,
            };

            if (profileExists) {
                // Update existing profile. Preserve its saved location.
                await craftad.updateArtisan(token, body);
            } else {
                // A new profile requires the artisan's actual GPS location.
                const coordinates = await getCurrentCoordinates();

                body.location = {
                    type: "Point",
                    coordinates,
                };

                await craftad.createArtisan(token, body);
                setProfileExists(true);
            }

            // Reload the persisted profile instead of trusting form state.
            const result = await craftad.artisanMe(token);
            const savedProfile = result?.artisan;

            if (!savedProfile) {
                throw new Error(
                    "Profile was saved, but we could not reload it. Please refresh."
                );
            }

            setArtisanProfile(savedProfile);

            setProfileExists(true);
            setProfileLoadFailed(false);
            setIsProfileEditing(false);

            setSkills(
                Array.isArray(savedProfile.skills)
                    ? savedProfile.skills.join(", ")
                    : ""
            );

            setYears(
                savedProfile.yearsOfExperience != null
                    ? String(savedProfile.yearsOfExperience)
                    : "0"
            );
            setBio(savedProfile.bio || "");
            setServiceLocations(getProfileServiceLocations(savedProfile));
            setIsPublic(Boolean(savedProfile.isPublic));

            setProfileNote({
                type: "success",
                text: "Your professional profile has been saved successfully.",
            });
        } catch (error) {
            setProfileNote({
                type: "error",
                text:
                    error instanceof Error
                        ? error.message
                        : "Could not save your profile.",
            });
        } finally {
            setProfileSaving(false);
        }
    }

    function handleCancelProfileEdit() {
        if (artisanProfile) {
            setSkills(
                Array.isArray(artisanProfile.skills)
                    ? artisanProfile.skills.join(", ")
                    : ""
            );

            setYears(
                artisanProfile.yearsOfExperience != null
                    ? String(artisanProfile.yearsOfExperience)
                    : "0"
            );

            setBio(artisanProfile.bio || "");

            setServiceLocations(getProfileServiceLocations(artisanProfile));

            setIsPublic(Boolean(artisanProfile.isPublic));
        }

        setProfileNote({ type: "", text: "" });
        setIsProfileEditing(false);
    }

    async function handleProfilePhotoUpload() {
        if (!profilePhotoFile || profilePhotoBusy) return;

        const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

        if (!allowedTypes.includes(profilePhotoFile.type)) {
            setProfilePhotoNote({
                type: "error",
                text: "Choose a JPEG, PNG, or WebP image.",
            });
            return;
        }

        if (profilePhotoFile.size > 5 * 1024 * 1024) {
            setProfilePhotoNote({
                type: "error",
                text: "Your profile photo must not exceed 5 MB.",
            });
            return;
        }

        const formData = new FormData();
        formData.append("image", profilePhotoFile);

        setProfilePhotoBusy(true);
        setProfilePhotoNote({ type: "", text: "" });

        try {
            await craftad.uploadArtisanProfilePhoto(token, formData);

            const refreshed = await craftad.artisanMe(token);
            const savedProfile = refreshed?.artisan;

            if (!savedProfile) {
                throw new Error(
                    "Photo uploaded, but the profile could not be refreshed. Please refresh your dashboard."
                );
            }

            setArtisanProfile(savedProfile);
            setProfilePhotoFile(null);

            setProfilePhotoNote({
                type: "success",
                text: "Profile photo updated successfully.",
            });
        } catch (error) {
            setProfilePhotoNote({
                type: "error",
                text: error?.message || "Could not upload your profile photo.",
            });
        } finally {
            setProfilePhotoBusy(false);
        }
    }

    async function handleProfilePhotoDelete() {
        if (profilePhotoBusy || !artisanProfile?.profilePhoto?.url) return;

        setProfilePhotoBusy(true);
        setProfilePhotoNote({ type: "", text: "" });

        try {
            await craftad.deleteArtisanProfilePhoto(token);

            const refreshed = await craftad.artisanMe(token);
            const savedProfile = refreshed?.artisan;

            if (!savedProfile) {
                throw new Error(
                    "Photo removed, but the profile could not be refreshed. Please refresh your dashboard."
                );
            }

            setArtisanProfile(savedProfile);
            setProfilePhotoFile(null);

            setProfilePhotoNote({
                type: "success",
                text: "Profile photo removed.",
            });
        } catch (error) {
            setProfilePhotoNote({
                type: "error",
                text: error?.message || "Could not remove your profile photo.",
            });
        } finally {
            setProfilePhotoBusy(false);
        }
    }
    async function handleCoverPhotoUpload() {
        if (!coverPhotoFile || coverPhotoBusy) return;

        const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

        if (!allowedTypes.includes(coverPhotoFile.type)) {
            setCoverPhotoNote({
                type: "error",
                text: "Choose a JPEG, PNG, or WebP image.",
            });
            return;
        }

        if (coverPhotoFile.size > 5 * 1024 * 1024) {
            setCoverPhotoNote({
                type: "error",
                text: "Your cover photo must not exceed 5 MB.",
            });
            return;
        }

        const formData = new FormData();
        formData.append("image", coverPhotoFile);

        setCoverPhotoBusy(true);
        setCoverPhotoNote({ type: "", text: "" });

        try {
            await craftad.uploadArtisanCoverPhoto(token, formData);

            const refreshed = await craftad.artisanMe(token);
            const savedProfile = refreshed?.artisan;

            if (!savedProfile) {
                throw new Error(
                    "Cover photo uploaded, but the profile could not be refreshed. Please refresh your dashboard."
                );
            }

            setArtisanProfile(savedProfile);
            setCoverPhotoFile(null);

            setCoverPhotoNote({
                type: "success",
                text: "Cover photo updated successfully.",
            });
        } catch (error) {
            setCoverPhotoNote({
                type: "error",
                text: error?.message || "Could not upload your cover photo.",
            });
        } finally {
            setCoverPhotoBusy(false);
        }
    }

    async function handleCoverPhotoDelete() {
        if (coverPhotoBusy || !artisanProfile?.coverPhoto?.url) return;

        setCoverPhotoBusy(true);
        setCoverPhotoNote({ type: "", text: "" });

        try {
            await craftad.deleteArtisanCoverPhoto(token);

            const refreshed = await craftad.artisanMe(token);
            const savedProfile = refreshed?.artisan;

            if (!savedProfile) {
                throw new Error(
                    "Cover photo removed, but the profile could not be refreshed. Please refresh your dashboard."
                );
            }

            setArtisanProfile(savedProfile);
            setCoverPhotoFile(null);

            setCoverPhotoNote({
                type: "success",
                text: "Cover photo removed.",
            });
        } catch (error) {
            setCoverPhotoNote({
                type: "error",
                text: error?.message || "Could not remove your cover photo.",
            });
        } finally {
            setCoverPhotoBusy(false);
        }
    }

    async function handleVerificationSubmit() {
        if (verificationBusy) return;

        const currentStatus = verification.status;

        if (["pending", "under_review", "approved"].includes(currentStatus)) {
            return;
        }

        if (currentStatus === "unavailable") {
            setVerificationNote({
                type: "error",
                text: "Refresh your dashboard before submitting verification.",
            });
            return;
        }

        setVerificationNote({ type: "", text: "" });

        if (!verificationFile) {
            setVerificationNote({
                type: "error",
                text: "Please select an identity document to upload.",
            });
            return;
        }

        const allowedTypes = [
            "image/jpeg",
            "image/png",
            "image/webp",
            "application/pdf",
        ];

        if (!allowedTypes.includes(verificationFile.type)) {
            setVerificationNote({
                type: "error",
                text: "Choose a JPEG, PNG, WebP, or PDF document.",
            });
            return;
        }

        if (verificationFile.size > 10 * 1024 * 1024) {
            setVerificationNote({
                type: "error",
                text: "Your document must not exceed 10 MB.",
            });
            return;
        }

        const formData = new FormData();
        formData.append("documentType", verificationDocumentType);
        formData.append("document", verificationFile);

        setVerificationBusy(true);

        try {
            const response = await craftad.submitArtisanVerification(
                token,
                formData
            );

            // Fetch the persisted status rather than relying only
            // on the upload response.
            setVerification(
                response?.verification || {
                    status: "pending",
                    rejectionReason: null,
                }
            );

            setVerificationFile(null);

// Refresh separately. A refresh failure must not turn
// a successful document upload into a reported failure.
            try {
                const refreshed = await craftad.artisanVerification(token);

                if (refreshed?.verification) {
                    setVerification(refreshed.verification);
                }
            } catch {
                // Keep the successful submission response.
            }

            setVerificationNote({
                type: "success",
                text:
                    response?.message ||
                    "Your identity document was submitted successfully.",
            });
        } catch (error) {
            setVerificationNote({
                type: "error",
                text:
                    error?.message ||
                    "We couldn't submit your identity document. Please try again.",
            });
        } finally {
            setVerificationBusy(false);
        }
    }

    async function handleVisibilityToggle() {
        if (!profileExists || visibilityBusy) return;
        setVisibilityBusy(true);
        setProfileNote({ type: "", text: "" });
        try {
            const response = await craftad.updateArtisanVisibility(token, !isPublic);
            setIsPublic(Boolean(response.isPublic ?? response.data?.isPublic));
            setProfileNote({ type: "success", text: response.message || "Profile visibility updated." });
        } catch (error) {
            const missing = error.payload?.missingRequirements;
            setProfileNote({
                type: "error",
                text: missing?.length
                    ? `Complete these before going public: ${missing.join(", ")}.`
                    : error.message || "Could not update profile visibility.",
            });
        } finally {
            setVisibilityBusy(false);
        }
    }

    return (
        <div
            className={`mx-auto w-full max-w-[1440px] pb-12 ${
                isArtisan
                    ? "grid grid-cols-1 gap-6 lg:grid-cols-[250px_minmax(0,1fr)] lg:gap-8"
                    : ""
            }`}
        >
            {isArtisan && (
                <aside className="min-w-0 lg:sticky lg:top-6 lg:h-fit">
                    <div className="rounded-2xl border border-line bg-cream p-4 shadow-card lg:p-5">
                        <div className="mb-5 hidden lg:block">
                            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-copper">
                                Artisan workspace
                            </p>
                            <h2 className="mt-1 font-display text-xl font-semibold text-ink">
                                Your workspace
                            </h2>
                        </div>


                        <nav
                            aria-label="Artisan dashboard navigation"
                            className="flex gap-2 overflow-x-auto lg:flex-col lg:overflow-visible"
                        >
                            {/* Primary navigation */}
                            <button
                                type="button"
                                onClick={() => setActiveDashboardSection("overview")}
                                aria-current={activeDashboardSection === "overview" ? "page" : undefined}
                                className={`inline-flex shrink-0 items-center gap-3 rounded-xl px-3 py-3 text-left text-sm transition ${
                                    activeDashboardSection === "overview"
                                        ? "bg-subtle font-semibold text-ink"
                                        : "font-medium text-muted hover:bg-subtle hover:text-ink"
                                }`}
                            >
                                <LayoutDashboard size={18} />
                                Dashboard Overview
                            </button>

                            <button
                                type="button"
                                onClick={() => setActiveDashboardSection("profile")}
                                aria-current={activeDashboardSection === "profile" ? "page" : undefined}
                                className={`inline-flex shrink-0 items-center gap-3 rounded-xl px-3 py-3 text-left text-sm transition ${
                                    activeDashboardSection === "profile"
                                        ? "bg-subtle font-semibold text-ink"
                                        : "font-medium text-muted hover:bg-subtle hover:text-ink"
                                }`}
                            >
                                <UserRound size={18} />
                                My Profile
                            </button>

                            <button
                                type="button"
                                onClick={() => setActiveDashboardSection("portfolio")}
                                aria-current={activeDashboardSection === "portfolio" ? "page" : undefined}
                                className={`inline-flex shrink-0 items-center gap-3 rounded-xl px-3 py-3 text-left text-sm transition ${
                                    activeDashboardSection === "portfolio"
                                        ? "bg-subtle font-semibold text-ink"
                                        : "font-medium text-muted hover:bg-subtle hover:text-ink"
                                }`}
                            >
                                <BriefcaseBusiness size={18} />
                                My Portfolio
                            </button>

                            <button
                                type="button"
                                onClick={() => setActiveDashboardSection("verified-work")}
                                aria-current={activeDashboardSection === "verified-work" ? "page" : undefined}
                                className={`inline-flex shrink-0 items-center gap-3 rounded-xl px-3 py-3 text-left text-sm transition ${
                                    activeDashboardSection === "verified-work"
                                        ? "bg-subtle font-semibold text-ink"
                                        : "font-medium text-muted hover:bg-subtle hover:text-ink"
                                }`}
                            >
                                <ShieldCheck size={18} />
                                Verified Work
                            </button>

                            <Link
                                to="/jobs"
                                className="inline-flex shrink-0 items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-muted no-underline transition hover:bg-subtle hover:text-ink"
                            >
                                <BriefcaseBusiness size={18} />
                                My Jobs
                            </Link>

                            {/* Secondary navigation */}
                            <div className="flex shrink-0 gap-2 lg:mt-3 lg:flex-col lg:border-t lg:border-line lg:pt-3">
                                <Link
                                    to="/chat"
                                    className="inline-flex shrink-0 items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-muted no-underline transition hover:bg-subtle hover:text-ink"
                                >
                                    <MessageCircle size={18} />
                                    Messages
                                </Link>

                                <Link
                                    to="/wallet"
                                    className="inline-flex shrink-0 items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-muted no-underline transition hover:bg-subtle hover:text-ink"
                                >
                                    <Wallet size={18} />
                                    Wallet
                                </Link>

                                <Link
                                    to="/notifications"
                                    aria-label="Notifications"
                                    title="Notifications"
                                    className="inline-flex shrink-0 items-center justify-center rounded-xl p-3 text-sm font-medium text-muted no-underline transition hover:bg-subtle hover:text-ink"
                                >
    <span className="relative">
        <Bell size={18} />

        {notificationUnreadCount > 0 && (
            <span className="absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[9px] font-bold leading-none text-white">
                {notificationUnreadCount > 99 ? "99+" : notificationUnreadCount}
            </span>
        )}
    </span>

                                    Notifications
                                </Link>
                            </div>
                        </nav>

                    </div>
                </aside>
            )}

            <main className="min-w-0 space-y-8 sm:space-y-10">
                <div
                    hidden={isArtisan && activeDashboardSection !== "overview"}
                    className="space-y-8 sm:space-y-10"
                >

                {/* Dashboard welcome and artisan identity */}
                {isArtisan ? (
                    <section className="relative isolate overflow-hidden rounded-[2rem] border border-white/10 bg-[#243D32] text-white shadow-raised">
                        {/* Cover photo */}
                        <div className="absolute inset-0">
                            {artisanProfile?.coverPhoto?.url && (
                                <img
                                    src={artisanProfile.coverPhoto.url}
                                    alt=""
                                    aria-hidden="true"
                                    className="h-full w-full object-cover"
                                />
                            )}
                            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/10" />
                        </div>

                        <div className="relative z-10 p-6 sm:p-8 lg:p-10">
                            <div className="flex flex-col gap-7 lg:flex-row lg:items-end lg:justify-between">
                                <div className="min-w-0 space-y-5">
                                <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#F5EFE7]">
                                    <span className="h-1.5 w-1.5 rounded-full bg-[#7AC7A4]" />
                                    Artisan workspace
                                </span>

                                    <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-end">
                                        {/* Profile picture */}
                                        <div className="h-24 w-24 shrink-0 overflow-hidden rounded-full border-4 border-[#F5EFE7] bg-[#365344] shadow-xl sm:h-28 sm:w-28">
                                            {artisanProfile?.profilePhoto?.url ? (
                                                <img
                                                    src={artisanProfile.profilePhoto.url}
                                                    alt="Your profile"
                                                    className="h-full w-full object-cover"
                                                />
                                            ) : (
                                                <div className="flex h-full w-full items-center justify-center text-2xl font-semibold text-white">
                                                    {(user?.fullName || "Artisan")
                                                        .split(/\s+/)
                                                        .filter(Boolean)
                                                        .slice(0, 2)
                                                        .map((part) => part[0]?.toUpperCase())
                                                        .join("")}
                                                </div>
                                            )}
                                        </div>

                                        <div className="min-w-0 pb-1">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <h1 className="break-words font-display text-3xl font-semibold tracking-tight text-[#FFF7E9] sm:text-4xl lg:text-5xl">
                                                    {user?.fullName || "Your Artisan Profile"}
                                                </h1>

                                                {verification.status === "approved" && (
                                                    <CircleCheck
                                                        size={23}
                                                        strokeWidth={2.5}
                                                        className="shrink-0 text-[#1877F2]"
                                                        aria-label="Identity verified"
                                                        title="Identity verified"
                                                    />
                                                )}
                                            </div>

                                            <p className="mt-2 text-sm font-medium text-[#F5EFE7]/80">
                                                {(artisanProfile?.skills || []).slice(0, 2).join(" & ") ||
                                                    "Professional Artisan"}
                                            </p>

                                            <div className="mt-3 flex flex-wrap items-center gap-2">
                                                {artisanProfile?.tier && (
                                                    <ProfessionalTierBadge
                                                        tier={artisanProfile.tier}
                                                        variant="dark"
                                                        size="md"
                                                    />
                                                )}

                                                <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium text-white/90">
                                                {artisanProfile?.totalJobsCompleted || 0} confirmed jobs
                                            </span>
                                            </div>
                                        </div>
                                    </div>

                                    <p className="max-w-xl text-sm leading-relaxed text-white/75">
                                        Welcome back. Manage your professional profile,
                                        discover opportunities and grow your business on Craftad.
                                    </p>
                                </div>

                                <div className="flex shrink-0 flex-wrap items-center gap-2.5">
                                    <button
                                        type="button"
                                        onClick={() => loadDashboard(true)}
                                        disabled={jobsLoading || refreshing}
                                        aria-label="Refresh workspace"
                                        title="Refresh workspace"
                                        className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white transition hover:bg-white/20 disabled:opacity-50"
                                    >
                                        <RefreshCw
                                            size={17}
                                            className={refreshing ? "animate-spin" : ""}
                                        />
                                    </button>

                                    <Link
                                        to="/jobs?view=all"
                                        className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#FFF7E9] px-6 text-sm font-semibold text-[#243D32] no-underline shadow-md transition hover:-translate-y-0.5 hover:bg-white"
                                    >
                                        Explore Open Jobs
                                        <ArrowUpRight size={17} />
                                    </Link>
                                </div>
                            </div>
                        </div>
                    </section>
                ) : (
                    <section
                        id="dashboard-overview"
                        className="relative isolate overflow-hidden rounded-[2rem] border border-white/10 bg-gradient-to-br from-[#1D1815] via-[#2A201A] to-[#853C22] p-6 text-[#F5EFE7] shadow-raised sm:p-9 lg:p-10"
                    >
                        <div className="relative z-10 flex flex-col justify-between gap-7 sm:flex-row sm:items-center">
                            <div className="max-w-2xl space-y-3.5">
                                <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#F5EFE7]">
                                    Customer workspace
                                </div>

                                <h1 className="font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl lg:text-5xl">
                                    Welcome back, {user?.fullName?.split(" ")[0] || "there"}.
                                </h1>

                                <p className="max-w-xl text-sm leading-relaxed text-[#F5EFE7]/80 sm:text-base">
                                    Post new jobs, compare artisan quotes, and monitor active milestones in one place.
                                </p>
                            </div>

                            <div className="flex shrink-0 items-center gap-2.5">
                                <button
                                    type="button"
                                    onClick={() => loadDashboard(true)}
                                    disabled={jobsLoading || refreshing}
                                    aria-label="Refresh workspace"
                                    title="Refresh workspace"
                                    className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white transition hover:bg-white/20 disabled:opacity-50"
                                >
                                    <RefreshCw
                                        size={17}
                                        className={refreshing ? "animate-spin" : ""}
                                    />
                                </button>

                                <Link
                                    to="/jobs/new"
                                    className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-[#FFFCF6] px-6 text-sm font-semibold text-[#211B17] no-underline shadow-md transition hover:-translate-y-0.5 hover:bg-white"
                                >
                                    <Plus size={17} />
                                    Post a Job
                                </Link>
                            </div>
                        </div>
                    </section>
                )}


                {/* Error Alert */}
            {note && (
                <div
                    role="alert"
                    className="rounded-2xl border border-danger/25 bg-danger-soft px-5 py-4 text-sm font-medium text-danger"
                >
                    {note}
                </div>
            )}

            {/* Key Metrics */}
            <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                <StatCard
                    label={isArtisan ? "Open Opportunities" : "Active Jobs"}
                    value={jobsLoading ? "—" : String(activeJobs.length)}
                    description={
                        isArtisan
                            ? "Live jobs accepting applications"
                            : "Jobs currently open or in progress"
                    }
                    icon={BriefcaseBusiness}
                />

                <StatCard
                    label="Escrow & Wallet"
                    value={
                        balance === null
                            ? "—"
                            : balanceVisible
                                ? formatNaira(balance)
                                : "₦ ••••••"
                    }
                    description="Available balance for payouts & hires"
                    icon={Wallet}
                    action={
                        balance !== null && (
                            <button
                                type="button"
                                onClick={() => setBalanceVisible((visible) => !visible)}
                                aria-label={
                                    balanceVisible ? "Hide wallet balance" : "Show wallet balance"
                                }
                                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted transition-colors hover:bg-subtle hover:text-ink"
                            >
                                {balanceVisible ? <EyeOff size={16} /> : <Eye size={16} />}
                            </button>
                        )
                    }
                />

                {isArtisan ? (
                    <>
                        <StatCard
                            label="Confirmed Jobs"
                            value={
                                profileLoading
                                    ? "—"
                                    : profileLoadFailed
                                        ? "Unavailable"
                                        : typeof artisanProfile?.totalJobsCompleted === "number" &&
                                        Number.isFinite(artisanProfile.totalJobsCompleted)
                                            ? String(artisanProfile.totalJobsCompleted)
                                            : "—"
                            }
                            description="Completed jobs confirmed by customers"
                            icon={CheckCircle2}
                            badge={{
                                text: "Verified work",
                                tone: "success",
                            }}
                        />

                        <StatCard
                            label="Profile Readiness"
                            value={
                                profileLoading
                                    ? "Loading..."
                                    : profileLoadFailed
                                        ? "Unavailable"
                                        : profileExists &&
                                        skills.trim() &&
                                        years !== "" &&
                                        bio.trim() &&
                                        serviceLocations.some((location) => location.area.trim())
                                            ? "Ready"
                                            : "Incomplete"
                            }
                            description="Complete your trade bio to win more bids"
                            icon={UserCheck}
                            badge={
                                profileLoading
                                    ? {
                                        text: "Checking profile",
                                        tone: "warning",
                                    }
                                    : profileLoadFailed
                                        ? {
                                            text: "Unable to verify",
                                            tone: "warning",
                                        }
                                        : {
                                            text:
                                                profileExists &&
                                                skills.trim() &&
                                                years !== "" &&
                                                bio.trim() &&
                                                serviceLocations.some((location) => location.area.trim())
                                                    ? "Profile complete"
                                                    : "Action needed",
                                            tone:
                                                profileExists &&
                                                skills.trim() &&
                                                years !== "" &&
                                                bio.trim() &&
                                                serviceLocations.some((location) => location.area.trim())
                                                    ? "success"
                                                    : "warning",
                                        }
                            }
                        />
                    </>
                ) : (
                    <StatCard
                        label="Completed Jobs"
                        value={jobsLoading ? "—" : String(completedJobsCount)}
                        description="Jobs signed off and paid out"
                        icon={CheckCircle2}
                        badge={{
                            text: "Account Active",
                            tone: "success",
                        }}
                    />
                )}
            </section>

            {/* Primary Action Strip */}
            <section className="flex flex-wrap items-center justify-between gap-4 rounded-[1.5rem] border border-line bg-cream p-4 shadow-card sm:px-6 sm:py-5">
                <div className="flex flex-wrap items-center gap-2.5">
                    <QuickLink to="/jobs?view=all">Browse Marketplace</QuickLink>
                    <QuickLink to="/jobs?view=assigned">Assigned Jobs</QuickLink>
                    <QuickLink to="/chat">Job Messages</QuickLink>
                </div>

                <Link
                    to="/wallet"
                    className="inline-flex min-h-10 items-center gap-2 rounded-full bg-copper px-5 text-xs font-semibold text-white no-underline transition-colors hover:bg-copper-deep"
                >
                    <span>Manage Wallet</span>
                    <ArrowRight size={14} />
                </Link>
            </section>
                    {!isArtisan && (
                        <CustomerWorkApprovals token={token} />
                    )}

            {!isArtisan && (
                <section
                    id="artisan-discovery-heading"
                    className="scroll-mt-24 rounded-3xl border border-line bg-cream p-5 shadow-card sm:p-7"
                >
                    <ArtisanDiscovery compact />
                </section>
            )}

                {/* Priority #1: Recent / Available Jobs */}
                <details open className="group rounded-3xl border border-line bg-cream p-5 shadow-card sm:p-7">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
                        <div>
                            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-copper">
                                Live Activity
                            </p>
                            <h2 className="mt-1 font-display text-2xl font-semibold text-ink sm:text-3xl">
                                {isArtisan ? "Available Jobs" : "Recent Jobs"}
                            </h2>
                        </div>

                        <span
                            aria-hidden="true"
                            className="shrink-0 text-lg text-muted transition-transform group-open:rotate-180"
                        >
            ⌄
        </span>
                    </summary>

                    <div className="mt-3">
                        <Link
                            to="/jobs"
                            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-paper px-4 py-2 text-xs font-semibold text-ink no-underline transition-colors hover:border-copper hover:text-copper"
                        >
                            <span>View all jobs</span>
                            <ArrowRight size={14} />
                        </Link>
                    </div>

                    <div className="mt-5 space-y-5 border-t border-line pt-5">
                        <div className="grid gap-3.5">
                    {jobsLoading ? (
                        Array.from({ length: 3 }).map((_, idx) => (
                            <div
                                key={idx}
                                className="h-24 animate-pulse rounded-2xl border border-line bg-cream/70 p-6"
                            />
                        ))
                    ) : jobs.length > 0 ? (
                        jobs.slice(0, 5).map((job) => (
                            <Link
                                key={job._id}
                                to={`/jobs/${job._id}`}
                                className="group flex flex-col justify-between gap-5 rounded-[1.5rem] border border-line bg-cream p-5 no-underline shadow-card transition-all duration-200 hover:-translate-y-1 hover:border-copper/40 hover:shadow-raised sm:flex-row sm:items-center sm:p-6"
                            >
                                <div className="min-w-0 space-y-2">
                                    <div className="flex flex-wrap items-center gap-2.5">
                                        <h3 className="truncate text-base font-semibold text-ink transition-colors group-hover:text-copper">
                                            {job.title || "Untitled Job"}
                                        </h3>

                                        <span className="rounded-full border border-line bg-subtle px-3 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
                      {job.category || "General"}
                    </span>
                                    </div>

                                    <p className="flex items-center gap-1.5 text-xs text-muted">
                                        <MapPin size={13} className="shrink-0 text-copper/80" />
                                        <span>{job.location || "Location not specified"}</span>
                                    </p>
                                </div>

                                <div className="flex items-center justify-between gap-4 sm:justify-end">

                                    <div className="sm:text-right">
                                        <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">
                                            {getJobPriceInfo(job, isArtisan).label}
                                        </p>

                                        <p className="font-display text-lg font-semibold text-ink">
                                            {getJobPriceInfo(job, isArtisan).value}
                                        </p>

                                        {getJobPriceInfo(job, isArtisan).detail && (
                                            <p className="mt-1 text-[11px] text-muted">
                                                {getJobPriceInfo(job, isArtisan).detail}
                                            </p>
                                        )}

                                        {getJobPriceInfo(job, isArtisan).secondary && (
                                            <p className="mt-1 text-[11px] text-muted">
                                                {getJobPriceInfo(job, isArtisan).secondary}
                                            </p>
                                        )}

                                        <span
                                            className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${getStatusBadgeStyle(
                                                job.status
                                            )}`}
                                        >
        {(job.status || "open").replaceAll("_", " ")}
    </span>
                                    </div>


                                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-paper text-muted transition-all group-hover:border-copper group-hover:bg-copper group-hover:text-white">
                    <ArrowUpRight size={16} />
                  </span>
                                </div>
                            </Link>
                        ))
                    ) : (
                        <div className="rounded-3xl border border-dashed border-line-strong bg-cream px-6 py-12 text-center">
                            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-subtle text-copper">
                                <BriefcaseBusiness size={22} />
                            </div>

                            <h3 className="mt-4 font-display text-xl font-semibold text-ink">
                                {isArtisan ? "No open opportunities yet" : "No jobs posted yet"}
                            </h3>

                            <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted">
                                {isArtisan
                                    ? "New local jobs will appear here as soon as customers publish them."
                                    : "Post your first job to receive quotes from vetted local artisans."}
                            </p>

                            <Link
                                to={isArtisan ? "/jobs?view=all" : "/jobs/new"}
                                className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-copper px-6 text-xs font-semibold text-white no-underline shadow-sm transition-colors hover:bg-copper-deep"
                            >
                                <span>{isArtisan ? "Explore Jobs" : "Post Your First Job"}</span>
                                <ArrowRight size={14} />
                            </Link>
                        </div>
                    )}
                        </div>
                    </div>
                </details>
                </div>

{isArtisan && (
                <div className="space-y-6">
                    <section
                        id="artisan-profile"
                        hidden={activeDashboardSection !== "profile"}
                        className="rounded-3xl border border-line bg-cream p-6 shadow-card sm:p-8"
                    >
                        {/* Profile heading */}
                        <details
                            hidden={activeDashboardSection !== "profile"}
                            open={!profileExists || isProfileEditing}
                            className="group rounded-2xl border border-line bg-paper p-5 sm:p-6"
                        >
                            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
                            <div>
                                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-copper">
                                    Professional profile
                                </p>
                                <h2 className="mt-1.5 font-display text-2xl font-semibold text-ink">
                                    Your artisan profile
                                </h2>
                                <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted">
                                    Tell customers what you do, where you work, and what makes your service reliable.
                                    Your public profile is only visible when you choose to publish it.
                                </p>
                            </div>

                            <span
                                className={`inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${
                                    isPublic ? "bg-success-soft text-success" : "bg-subtle text-muted"
                                }`}
                            >
                    <span
                        className={`h-1.5 w-1.5 rounded-full ${
                            isPublic ? "bg-success" : "bg-muted"
                        }`}
                    />
                                {isPublic ? "Public profile" : "Private profile"}
                                </span>

                                <span
                                    aria-hidden="true"
                                    className="shrink-0 text-lg text-muted transition-transform group-open:rotate-180"
                                >
                    ⌄
                </span>
                            </summary>

                        {/* Create or edit profile */}
                        {(!profileExists || isProfileEditing) && (
                            <form className="grid gap-5" onSubmit={handleProfileSubmit}>
                                <div className="grid gap-4 md:grid-cols-2">
                                    <div className="space-y-1.5">
                                        <label htmlFor="artisan-skills" className="text-xs font-semibold text-ink">
                                            Trade skills
                                        </label>
                                        <input
                                            id="artisan-skills"
                                            value={skills}
                                            onChange={(event) => setSkills(event.target.value)}
                                            placeholder="e.g. Carpentry, Plumbing, Tiling"
                                            className="min-h-11 w-full rounded-xl border border-line bg-paper px-3.5 text-sm text-ink outline-none transition focus:border-copper focus:ring-2 focus:ring-copper/15"
                                            required
                                        />
                                        <p className="text-[11px] text-muted">
                                            Separate skills with commas. Maximum 20.
                                        </p>
                                    </div>

                                    <div className="space-y-1.5">
                                        <label htmlFor="artisan-years" className="text-xs font-semibold text-ink">
                                            Years of experience
                                        </label>
                                        <input
                                            id="artisan-years"
                                            type="number"
                                            min="0"
                                            max="60"
                                            value={years}
                                            onChange={(event) => setYears(event.target.value)}
                                            className="min-h-11 w-full rounded-xl border border-line bg-paper px-3.5 text-sm text-ink outline-none transition focus:border-copper focus:ring-2 focus:ring-copper/15"
                                            required
                                        />
                                    </div>
                                </div>

                                <div className="space-y-1.5">
                                    <label htmlFor="artisan-bio" className="text-xs font-semibold text-ink">
                                        Professional bio
                                    </label>
                                    <textarea
                                        id="artisan-bio"
                                        value={bio}
                                        onChange={(event) => setBio(event.target.value)}
                                        rows={4}
                                        maxLength={1000}
                                        placeholder="Describe your experience, specialties, the type of projects you handle, and how you approach your work…"
                                        className="w-full resize-y rounded-xl border border-line bg-paper p-3.5 text-sm text-ink outline-none transition focus:border-copper focus:ring-2 focus:ring-copper/15"
                                    />
                                    <p className="text-right text-[11px] text-muted">
                                        {bio.length}/1000
                                    </p>
                                </div>

                                <div className="space-y-3">
                                    <div>
                                        <h3 className="text-sm font-semibold text-ink">
                                            Service coverage
                                        </h3>
                                        <p className="mt-1 text-xs leading-relaxed text-muted">
                                            Add the places where customers can hire you. Set a travel radius
                                            for each area. Listing an area does not make it your home location.
                                        </p>
                                    </div>

                                    <div className="space-y-3">
                                        {serviceLocations.map((location, index) => (
                                            <div
                                                key={index}
                                                className="rounded-xl border border-line bg-white p-4 shadow-sm transition hover:border-copper/50"
                                            >
                                                <div className="mb-3 flex items-center justify-between gap-3">
                                                    <p className="inline-flex items-center gap-2 text-xs font-semibold text-[#284536]">
    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#E8EFE9] text-[11px] text-[#315A43]">
        {index + 1}
    </span>
                                                        Service area
                                                    </p>

                                                    <button
                                                        type="button"
                                                        onClick={() => removeServiceLocation(index)}
                                                        className="text-xs font-semibold text-danger transition hover:underline"
                                                        aria-label={`Remove service location ${index + 1}`}
                                                    >
                                                        Remove
                                                    </button>
                                                </div>

                                                <div className="grid gap-3 sm:grid-cols-[1fr_180px]">
                                                    <div className="space-y-1.5">
                                                        <label
                                                            htmlFor={`artisan-service-area-${index}`}
                                                            className="text-xs font-medium text-muted"
                                                        >
                                                            Town or neighbourhood
                                                        </label>
                                                        <input
                                                            id={`artisan-service-area-${index}`}
                                                            type="text"
                                                            maxLength={100}
                                                            value={location.area}
                                                            onChange={(event) =>
                                                                updateServiceLocation(
                                                                    index,
                                                                    "area",
                                                                    event.target.value
                                                                )
                                                            }
                                                            placeholder="e.g. Ibadan, Bodija, Lagos"
                                                            className="min-h-11 w-full rounded-xl border border-line bg-paper px-3.5 text-sm text-ink outline-none transition focus:border-copper focus:ring-2 focus:ring-copper/15"
                                                        />
                                                    </div>

                                                    <div className="space-y-1.5">
                                                        <label
                                                            htmlFor={`artisan-service-radius-${index}`}
                                                            className="text-xs font-medium text-muted"
                                                        >
                                                            Travel radius
                                                        </label>
                                                        <div className="relative">
                                                            <input
                                                                id={`artisan-service-radius-${index}`}
                                                                type="number"
                                                                min="1"
                                                                max="200"
                                                                value={location.radiusKm}
                                                                onChange={(event) =>
                                                                    updateServiceLocation(
                                                                        index,
                                                                        "radiusKm",
                                                                        event.target.value
                                                                    )
                                                                }
                                                                className="min-h-11 w-full rounded-xl border border-line bg-paper px-3.5 pr-12 text-sm text-ink outline-none transition focus:border-copper focus:ring-2 focus:ring-copper/15"
                                                            />
                                                            <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-muted">
                                                                km
                                                            </span>
                                                        </div>
                                                        <p className="text-[11px] text-muted">
                                                            Between 1 and 200 km
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    <button
                                        type="button"
                                        onClick={addServiceLocation}
                                        disabled={serviceLocations.length >= 20}
                                        className="inline-flex min-h-10 items-center justify-center gap-2 rounded-full border border-line px-4 text-xs font-semibold text-ink transition hover:border-copper hover:text-copper disabled:cursor-not-allowed disabled:opacity-50"
                                    >
                                        <span className="text-base leading-none">+</span>
                                        Add another location
                                    </button>

                                    <p className="text-[11px] text-muted">
                                        You can add up to 20 locations. Each location has its own travel radius.
                                    </p>
                                </div>

                                {/* Save and cancel */}
                                <div className="flex flex-wrap items-center gap-3 border-t border-line pt-5">
                                    <button
                                        type="submit"
                                        disabled={profileSaving || profileLoading || profileLoadFailed}
                                        className="inline-flex min-h-11 items-center justify-center rounded-full bg-copper px-6 text-sm font-semibold text-white transition hover:bg-copper-deep disabled:cursor-not-allowed disabled:opacity-60"
                                    >
                                        {profileSaving ? "Saving profile…" : "Save profile"}
                                    </button>

                                    {profileExists && (
                                        <button
                                            type="button"
                                            onClick={handleCancelProfileEdit}
                                            disabled={profileSaving}
                                            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-line bg-paper px-5 text-sm font-semibold text-ink transition hover:border-copper disabled:opacity-50"
                                        >
                                            <X size={16} />
                                            Cancel
                                        </button>
                                    )}
                                </div>
                            </form>
                        )}

                        {/* Saved profile summary */}
                        {profileExists && !isProfileEditing && artisanProfile && (
                            <div className="space-y-5">
                                <div className="flex flex-col gap-5 rounded-2xl border border-line bg-paper p-5 sm:flex-row sm:items-start sm:p-6">
                                    <div className="flex shrink-0 flex-col items-center gap-3">
                                        <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border-2 border-copper/20 bg-subtle text-2xl font-semibold text-copper">
                                            {artisanProfile.profilePhoto?.url ? (
                                                <img
                                                    src={artisanProfile.profilePhoto.url}
                                                    alt="Your artisan profile"
                                                    className="h-full w-full object-cover"
                                                />
                                            ) : (
                                                (user?.fullName || "Artisan")
                                                    .split(/\s+/)
                                                    .filter(Boolean)
                                                    .slice(0, 2)
                                                    .map((part) => part[0]?.toUpperCase())
                                                    .join("")
                                            )}
                                        </div>

                                        <label
                                            htmlFor="artisan-profile-photo"
                                            className="inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-full border border-line px-3.5 text-xs font-semibold text-ink transition hover:border-copper hover:text-copper"
                                        >
                                            <Camera size={14} />
                                            {artisanProfile.profilePhoto?.url ? "Change photo" : "Add photo"}
                                        </label>

                                        <input
                                            id="artisan-profile-photo"
                                            type="file"
                                            accept="image/jpeg,image/png,image/webp"
                                            className="hidden"
                                            disabled={profilePhotoBusy}
                                            onChange={(event) => {
                                                setProfilePhotoFile(event.target.files?.[0] || null);
                                                setProfilePhotoNote({ type: "", text: "" });
                                            }}
                                        />

                                        {artisanProfile.profilePhoto?.url && (
                                            <button
                                                type="button"
                                                onClick={handleProfilePhotoDelete}
                                                disabled={profilePhotoBusy}
                                                className="text-xs font-medium text-danger hover:underline disabled:opacity-50"
                                            >
                                                Remove photo
                                            </button>
                                        )}
                                    </div>

                                    <div className="min-w-0 flex-1 space-y-3">
                                        <div className="flex flex-wrap items-start justify-between gap-3">
                                            <div>
                                                <h3 className="font-display text-xl font-semibold text-ink">
                                                    {user?.fullName || "Your artisan profile"}
                                                </h3>
                                                <p className="mt-1 text-xs text-muted">
                                                    {artisanProfile.yearsOfExperience} years of experience
                                                </p>
                                            </div>

                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setProfileNote({ type: "", text: "" });
                                                    setIsProfileEditing(true);
                                                }}
                                                className="inline-flex min-h-10 items-center gap-2 rounded-full border border-line bg-cream px-4 text-sm font-semibold text-ink transition hover:border-copper hover:text-copper"
                                            >
                                                <Pencil size={15} />
                                                Edit profile
                                            </button>
                                        </div>

                                        <div className="flex flex-wrap gap-2">
                                            {(artisanProfile.skills || []).map((skill) => (
                                                <span
                                                    key={skill}
                                                    className="rounded-full bg-subtle px-3 py-1 text-xs font-medium text-ink"
                                                >
                                        {skill}
                                    </span>
                                            ))}
                                        </div>

                                        {artisanProfile.bio && (
                                            <p className="whitespace-pre-line text-sm leading-relaxed text-muted">
                                                {artisanProfile.bio}
                                            </p>
                                        )}


                                        <div className="rounded-2xl border border-line bg-cream p-4">
                                            <div className="flex items-center justify-between gap-3">
                                                <div>
                                                    <h3 className="text-sm font-semibold text-[#284536]">
                                                        Areas you serve
                                                    </h3>
                                                    <p className="mt-1 text-xs leading-relaxed text-muted">
                                                        Your listed service locations and travel coverage.
                                                    </p>
                                                </div>

                                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#E8EFE9]">
                                                    <MapPin size={17} className="text-[#315A43]" />
                                                </div>
                                            </div>

                                            <div className="mt-4 grid gap-2 sm:grid-cols-2">
                                                {getProfileServiceLocations(artisanProfile)
                                                    .filter((location) => location.area.trim())
                                                    .map((location, index) => (
                                                        <div
                                                            key={`${location.area}-${index}`}
                                                            className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-line bg-white p-3"
                                                        >
                                                            <div className="flex min-w-0 items-center gap-2">
                                                                <MapPin
                                                                    size={14}
                                                                    className="shrink-0 text-copper"
                                                                />
                                                                <span className="break-words text-sm font-semibold text-[#284536]">
                            {location.area}
                        </span>
                                                            </div>

                                                            <span className="shrink-0 rounded-full bg-[#E8EFE9] px-2.5 py-1 text-[11px] font-semibold text-[#315A43]">
                        {location.radiusKm} km
                    </span>
                                                        </div>
                                                    ))}
                                            </div>

                                            {!getProfileServiceLocations(artisanProfile).some(
                                                (location) => location.area.trim()
                                            ) && (
                                                <p className="mt-3 rounded-xl border border-dashed border-line bg-white p-4 text-sm text-muted">
                                                    You haven't added any service locations yet.
                                                </p>
                                            )}
                                        </div>

                                    </div>
                                </div>

                                {/* Cover photo management */}
                                <div className="space-y-4 rounded-2xl border border-line bg-paper p-4 sm:p-5">
                                    <div>
                                        <h3 className="text-sm font-semibold text-ink">
                                            Profile cover photo
                                        </h3>
                                        <p className="mt-1 text-xs leading-relaxed text-muted">
                                            This image appears at the top of your public artisan profile.
                                        </p>
                                    </div>

                                    <div className="relative h-36 overflow-hidden rounded-xl bg-gradient-to-r from-[#243D32] to-[#42634E] sm:h-44">
                                        {coverPhotoPreview ? (
                                            <img
                                                src={coverPhotoPreview}
                                                alt="Selected cover photo preview"
                                                className="h-full w-full object-cover"
                                            />
                                        ) : artisanProfile.coverPhoto?.url ? (
                                            <img
                                                src={artisanProfile.coverPhoto.url}
                                                alt="Your current profile cover"
                                                className="h-full w-full object-cover"
                                            />
                                        ) : (
                                            <div className="flex h-full items-center justify-center px-4 text-sm text-white/80">
                                                No cover photo uploaded
                                            </div>
                                        )}
                                    </div>

                                    <div className="flex flex-wrap items-center gap-3">
                                        <label
                                            htmlFor="artisan-cover-photo"
                                            className={`inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full border border-line px-4 text-xs font-semibold text-ink transition hover:border-copper hover:text-copper ${
                                                coverPhotoBusy ? "pointer-events-none opacity-50" : ""
                                            }`}
                                        >
                                            <Camera size={14} />
                                            {artisanProfile.coverPhoto?.url
                                                ? "Change cover photo"
                                                : "Choose cover photo"}
                                        </label>

                                        <input
                                            id="artisan-cover-photo"
                                            type="file"
                                            accept="image/jpeg,image/png,image/webp"
                                            className="hidden"
                                            disabled={coverPhotoBusy}
                                            onChange={(event) => {
                                                setCoverPhotoFile(
                                                    event.target.files?.[0] || null
                                                );
                                                setCoverPhotoNote({
                                                    type: "",
                                                    text: "",
                                                });
                                                event.target.value = "";
                                            }}
                                        />

                                        {artisanProfile.coverPhoto?.url && (
                                            <button
                                                type="button"
                                                onClick={handleCoverPhotoDelete}
                                                disabled={coverPhotoBusy}
                                                className="text-xs font-medium text-danger hover:underline disabled:opacity-50"
                                            >
                                                Remove cover
                                            </button>
                                        )}
                                    </div>

                                    {coverPhotoFile && (
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="min-w-0 flex-1 text-xs text-muted">
                                                {coverPhotoFile.name} ·{" "}
                                                {(coverPhotoFile.size / (1024 * 1024)).toFixed(2)} MB
                                            </span>

                                            <button
                                                type="button"
                                                onClick={handleCoverPhotoUpload}
                                                disabled={coverPhotoBusy}
                                                className="min-h-10 rounded-full bg-copper px-4 text-xs font-semibold text-white hover:bg-copper-deep disabled:opacity-50"
                                            >
                                                {coverPhotoBusy ? "Uploading…" : "Upload cover"}
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() => setCoverPhotoFile(null)}
                                                disabled={coverPhotoBusy}
                                                className="min-h-10 rounded-full border border-line px-4 text-xs font-semibold text-ink disabled:opacity-50"
                                            >
                                                Cancel
                                            </button>
                                        </div>
                                    )}

                                    {coverPhotoNote.text && (
                                        <p
                                            role="status"
                                            className={`text-sm font-medium ${
                                                coverPhotoNote.type === "error"
                                                    ? "text-danger"
                                                    : "text-success"
                                            }`}
                                        >
                                            {coverPhotoNote.text}
                                        </p>
                                    )}
                                </div>

                                {/* Selected photo preview and upload */}
                                {profilePhotoFile && (
                                    <div className="flex flex-col gap-4 rounded-2xl border border-line bg-paper p-4 sm:flex-row sm:items-center">
                                        {profilePhotoPreview && (
                                            <img
                                                src={profilePhotoPreview}
                                                alt="Selected profile photo preview"
                                                className="h-16 w-16 rounded-full object-cover"
                                            />
                                        )}

                                        <div className="min-w-0 flex-1">
                                            <p className="text-sm font-semibold text-ink">
                                                New profile photo selected
                                            </p>
                                            <p className="text-xs text-muted">
                                                {profilePhotoFile.name} ·{" "}
                                                {(profilePhotoFile.size / (1024 * 1024)).toFixed(2)} MB
                                            </p>
                                        </div>

                                        <div className="flex flex-wrap gap-2">
                                            <button
                                                type="button"
                                                onClick={handleProfilePhotoUpload}
                                                disabled={profilePhotoBusy}
                                                className="min-h-10 rounded-full bg-copper px-4 text-xs font-semibold text-white hover:bg-copper-deep disabled:opacity-50"
                                            >
                                                {profilePhotoBusy ? "Uploading…" : "Upload photo"}
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() => setProfilePhotoFile(null)}
                                                disabled={profilePhotoBusy}
                                                className="min-h-10 rounded-full border border-line px-4 text-xs font-semibold text-ink disabled:opacity-50"
                                            >
                                                Cancel
                                            </button>
                                        </div>
                                    </div>
                                )}

                                {profilePhotoNote.text && (
                                    <p
                                        role="status"
                                        className={`text-sm font-medium ${
                                            profilePhotoNote.type === "error" ? "text-danger" : "text-success"
                                        }`}
                                    >
                                        {profilePhotoNote.text}
                                    </p>
                                )}
                            </div>
                        )}
            </details>

                        {/* Identity verification stays outside the edit form */}
                        {profileExists && (
                            <details
                                id="artisan-verification"
                                hidden={activeDashboardSection !== "profile"}
                                className="group rounded-2xl border border-line bg-paper p-5 sm:p-6"
                            >
                                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <UserCheck size={19} className="text-copper" />
                                            <p className="text-sm font-semibold text-ink">
                                                Identity verification
                                            </p>
                                        </div>
                                        <p className="mt-1 text-xs leading-relaxed text-muted">
                                            Verify your identity to build trust with customers on Craftad.
                                            Your document is only accessible to authorised reviewers.
                                        </p>
                                    </div>

                                    <span
                                        className={`inline-flex w-fit items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold capitalize ${
                                            verification.status === "approved"
                                                ? "bg-success-soft text-success"
                                                : verification.status === "rejected"
                                                    ? "bg-danger-soft text-danger"
                                                    : ["pending", "under_review"].includes(verification.status)
                                                        ? "bg-warning-soft text-warning"
                                                        : "bg-subtle text-muted"
                                        }`}
                                    >
                            {verification.status === "approved" && <BadgeCheck size={15} />}
                                        {String(verification.status || "not_submitted").replaceAll("_", " ")}
                       </span>

                                    <span
                                        aria-hidden="true"
                                        className="shrink-0 text-lg text-muted transition-transform group-open:rotate-180"
                                    >
    ⌄
</span>
                                </summary>

                                {verification.documentType && (
                                    <p className="text-xs text-muted">
                                        Submitted document:{" "}
                                        <span className="font-semibold capitalize text-ink">
                                {String(verification.documentType).replaceAll("_", " ")}
                            </span>
                                        {verification.submittedAt && (
                                            <>
                                                {" "}· Submitted{" "}
                                                {new Date(verification.submittedAt).toLocaleDateString("en-NG")}
                                            </>
                                        )}
                                    </p>
                                )}

                                {verification.status === "approved" && (
                                    <div className="rounded-xl border border-success/20 bg-success-soft p-4">
                                        <p className="text-sm font-semibold text-success">
                                            Your identity has been verified.
                                        </p>
                                    </div>
                                )}

                                {["pending", "under_review"].includes(verification.status) && (
                                    <div className="rounded-xl border border-warning/20 bg-warning-soft p-4">
                                        <p className="text-sm font-semibold text-ink">
                                            Your document is awaiting review.
                                        </p>
                                        <p className="mt-1 text-xs leading-relaxed text-muted">
                                            The Craftad team is reviewing your submission. You cannot
                                            submit another document while this review is in progress.
                                        </p>
                                    </div>
                                )}

                                {verification.status === "rejected" && (
                                    <div className="rounded-xl border border-danger/20 bg-danger-soft p-4">
                                        <p className="text-sm font-semibold text-danger">
                                            Your previous submission was rejected.
                                        </p>
                                        <p className="mt-1 text-xs leading-relaxed text-danger">
                                            {verification.rejectionReason ||
                                                "Please submit a valid identity document again."}
                                        </p>
                                        <p className="mt-2 text-xs text-muted">
                                            Review the reason above before submitting another document.
                                        </p>
                                    </div>
                                )}

                                {verification.status === "unavailable" && (
                                    <p className="text-xs text-danger">
                                        Verification status could not be loaded. Refresh your dashboard
                                        before submitting a document.
                                    </p>
                                )}

                                {!["approved", "pending", "under_review", "unavailable"].includes(
                                    verification.status
                                ) && (
                                    <div className="space-y-4 border-t border-line pt-4">
                                        <div>
                                            <h3 className="text-sm font-semibold text-ink">
                                                {verification.status === "rejected"
                                                    ? "Submit a new document"
                                                    : "Submit your identity document"}
                                            </h3>
                                            <p className="mt-1 text-xs leading-relaxed text-muted">
                                                Select a government-issued identity document. Make sure
                                                the image or scan is clear and all details are readable.
                                            </p>
                                        </div>

                                        <div className="grid gap-4 sm:grid-cols-2">
                                            <div className="space-y-1.5">
                                                <label
                                                    htmlFor="verification-document-type"
                                                    className="text-xs font-semibold text-ink"
                                                >
                                                    Document type
                                                </label>
                                                <select
                                                    id="verification-document-type"
                                                    value={verificationDocumentType}
                                                    onChange={(event) =>
                                                        setVerificationDocumentType(event.target.value)
                                                    }
                                                    disabled={verificationBusy}
                                                    className="min-h-11 w-full rounded-xl border border-line bg-cream px-3.5 text-sm text-ink outline-none focus:border-copper focus:ring-2 focus:ring-copper/15 disabled:opacity-60"
                                                >
                                                    <option value="nin">National Identification Number (NIN)</option>
                                                    <option value="international_passport">International Passport</option>
                                                    <option value="drivers_license">Driver's Licence</option>
                                                    <option value="voters_card">Voter's Card</option>
                                                </select>
                                            </div>

                                            <div className="space-y-1.5">
                                                <label
                                                    htmlFor="verification-document"
                                                    className="text-xs font-semibold text-ink"
                                                >
                                                    Identity document
                                                </label>
                                                <input
                                                    key={verificationFile?.name || "verification-empty"}
                                                    id="verification-document"
                                                    type="file"
                                                    accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
                                                    disabled={verificationBusy}
                                                    onChange={(event) => {
                                                        setVerificationFile(event.target.files?.[0] || null);
                                                        setVerificationNote({ type: "", text: "" });
                                                    }}
                                                    className="block min-h-11 w-full rounded-xl border border-line bg-cream p-2 text-xs text-muted file:mr-3 file:rounded-lg file:border-0 file:bg-subtle file:px-3 file:py-2 file:text-xs file:font-semibold file:text-ink disabled:opacity-60"
                                                />
                                                <p className="text-[11px] text-muted">
                                                    JPEG, PNG, WebP or PDF. Maximum size: 10 MB.
                                                </p>
                                            </div>
                                        </div>

                                        {verificationFile && (
                                            <div className="rounded-xl bg-subtle p-3">
                                                <p className="break-all text-xs font-medium text-ink">
                                                    {verificationFile.name}
                                                </p>
                                                <p className="mt-1 text-[11px] text-muted">
                                                    {(verificationFile.size / (1024 * 1024)).toFixed(2)} MB
                                                </p>
                                            </div>
                                        )}

                                        <button
                                            type="button"
                                            onClick={handleVerificationSubmit}
                                            disabled={verificationBusy || !verificationFile}
                                            className="inline-flex min-h-11 items-center justify-center rounded-full bg-copper px-6 text-sm font-semibold text-white transition hover:bg-copper-deep disabled:cursor-not-allowed disabled:opacity-50"
                                        >
                                            {verificationBusy
                                                ? "Submitting document…"
                                                : verification.status === "rejected"
                                                    ? "Resubmit identity document"
                                                    : "Submit for verification"}
                                        </button>
                                    </div>
                                )}

                                {verificationNote.text && (
                                    <p
                                        role="status"
                                        aria-live="polite"
                                        className={`text-sm font-medium ${
                                            verificationNote.type === "error" ? "text-danger" : "text-success"
                                        }`}
                                    >
                                        {verificationNote.text}
                                    </p>
                                )}
                            </details>
                        )}

                        {/* Profile visibility controls */}
                        {profileExists && (
                            <div
                                hidden={activeDashboardSection !== "profile"}
                                className="flex flex-wrap items-center gap-3 border-t border-line pt-5"
                            >
                                <button
                                    type="button"
                                    onClick={handleVisibilityToggle}
                                    disabled={visibilityBusy || profileLoading || profileLoadFailed}
                                    className={`inline-flex min-h-11 items-center justify-center rounded-full border px-5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                                        isPublic
                                            ? "border-line bg-paper text-ink hover:border-danger hover:text-danger"
                                            : "border-success/30 bg-success-soft text-success hover:border-success"
                                    }`}
                                >
                                    {visibilityBusy
                                        ? "Updating…"
                                        : isPublic
                                            ? "Make profile private"
                                            : "Publish profile"}
                                </button>

                                {isPublic && (
                                    <Link
                                        to={`/artisans/${user?.id || user?._id}`}
                                        className="inline-flex min-h-11 items-center justify-center rounded-full border border-line bg-paper px-5 text-sm font-semibold text-ink no-underline transition hover:border-copper hover:text-copper"
                                    >
                                        View public profile
                                    </Link>
                                )}

                                {profileNote.text && (
                                    <p
                                        role="status"
                                        className={`text-sm font-medium ${
                                            profileNote.type === "error" ? "text-danger" : "text-success"
                                        }`}
                                    >
                                        {profileNote.text}
                                    </p>
                                )}
                            </div>
                        )}
                    </section>

                    {/* Portfolio remains separate from the profile photo and identity documents */}
                    <details
                        hidden={activeDashboardSection !== "portfolio"}
                        className="group rounded-2xl border border-line bg-paper p-5 sm:p-6"
                    >
                        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
                            <div>
                                <h3 className="text-sm font-semibold text-ink">
                                    Portfolio Manager
                                </h3>
                                <p className="mt-1 text-xs text-muted">
                                    Manage the work and images displayed in your portfolio.
                                </p>
                            </div>

                            <span
                                aria-hidden="true"
                                className="shrink-0 text-lg text-muted transition-transform group-open:rotate-180"
                            >
            ⌄
        </span>
                        </summary>

                        <div className="mt-5 border-t border-line pt-5">
                            <ArtisanPortfolioManager
                                token={token}
                                profileExists={profileExists}
                            />
                        </div>
                    </details>
                </div>
            )}
                <ArtisanVerifiedWork
                    token={token}
                    active={activeDashboardSection === "verified-work"}
                />
            </main>

        </div>
    );
}

function StatCard({ label, value, description, icon: Icon, badge, action }) {
    const badgeClasses =
        badge?.tone === "warning"
            ? "bg-warning-soft text-warning"
            : "bg-success-soft text-success";

    return (
        <article className="group relative flex min-h-[172px] flex-col justify-between overflow-hidden rounded-[1.5rem] border border-line bg-cream p-5 shadow-card transition-all duration-200 hover:-translate-y-1 hover:border-line-strong hover:shadow-raised sm:p-6">
            <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                        {label}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                        <p className="break-words font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
                            {value}
                        </p>
                        {action}
                    </div>
                </div>

                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-copper/15 bg-copper/10 text-copper transition-colors group-hover:bg-copper/15">
                    <Icon size={20} strokeWidth={1.8} />
                </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-line/70 pt-3.5">
                <p className="text-xs leading-relaxed text-muted">{description}</p>
                {badge && (
                    <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badgeClasses}`}
                    >
            <span className="h-1.5 w-1.5 rounded-full bg-current" />
                        {badge.text}
          </span>
                )}
            </div>
        </article>
    );
}

function QuickLink({ to, children }) {
    return (
        <Link
            to={to}
            className="inline-flex min-h-10 items-center rounded-full border border-line bg-paper px-4 text-xs font-semibold text-ink no-underline transition-all hover:border-copper hover:bg-raised"
        >
            {children}
        </Link>
    );
}