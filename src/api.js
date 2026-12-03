const BASE =
    import.meta.env.VITE_API_BASE_URL ||
    "https://craftad-lite-2.onrender.com";

export class ApiError extends Error {
    constructor(message, status, payload) {
        super(message);
        this.name = "ApiError";
        this.status = status;
        this.payload = payload;
    }
}

async function request(path, init = {}, token) {
    const headers = new Headers(init.headers);
    const method = init.method || "GET";

    const isFormData =
        typeof FormData !== "undefined" &&
        init.body instanceof FormData;

    if (init.body && !isFormData && !headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
    }

    if (token) {
        headers.set("Authorization", `Bearer ${token}`);
    }

    // IDEMPOTENCY INJECTION: Automatically protect every mutation from double-clicks
    const isMutation = ["POST", "PATCH", "PUT", "DELETE"].includes(method);
    if (isMutation && !headers.has("Idempotency-Key")) {
        headers.set("Idempotency-Key", crypto.randomUUID());
    }

    try {
        const res = await fetch(`${BASE}${path}`, {
            ...init,
            method,
            headers,
            cache: "no-store",
        });
        const data = await res.json().catch(() => ({}));

        if (!res.ok) {
            // 401 INTERCEPTOR: Automatically kill the session and alert the UI
            if (res.status === 401) {
                clearSession();
                if (typeof window !== "undefined") {
                    window.dispatchEvent(new Event("craftad:unauthorized"));
                }
            }
            throw new ApiError(
                data.message || data.error || "An unexpected error occurred",
                res.status,
                data
            );
        }
        return data;
    } catch (error) {
        if (error instanceof ApiError) throw error;
        throw new ApiError("Network error or server is unreachable", 0, null);
    }
}

export const craftad = {
    register: (body) => request("/api/auth/register", { method: "POST", body: JSON.stringify(body) }),
    login: (body) => request("/api/auth/login", { method: "POST", body: JSON.stringify(body) }),
    profile: (token) => request("/api/auth/profile", {}, token),
    myJobs: (token) => request("/api/job/my-jobs?limit=50", {}, token),
    openJobs: (token) => request("/api/job/open-jobs?limit=50", {}, token),
    createJob: (token, formData) => request("/api/job/create-job", {method: "POST", body: formData}, token),
    startJob: (token, id) => request(`/api/job/${id}/start`, { method: "PATCH" }, token),
    rejectJob: (token, id) => request(`/api/job/${id}/reject`, { method: "PATCH" }, token),
    completeJob: (token, id) => request(`/api/job/${id}/complete`, { method: "PATCH" }, token),
    confirmJob: (token, id) => request(`/api/job/${id}/confirm`, { method: "PATCH" }, token),
    apply: (token, id, body) => request(`/api/applications/apply/${id}`, { method: "POST", body: JSON.stringify(body) }, token),
    applications: (token, id) => request(`/api/applications/job/${id}`, {}, token),
    myJobApplication: (token, jobId) => request(`/api/applications/my/${jobId}`, {}, token),
    acceptApplication: (token, id, body = {}) => request(`/api/applications/accept/${id}`, {method: "PATCH", body: JSON.stringify(body)}, token),
    rejectApplication: (token, id) => request(`/api/applications/${id}/reject`, { method: "PATCH" }, token),
    // Application-specific negotiation conversations
    conversations: (token) => request("/api/chat/conversations", {}, token),
    unreadCount: (token) => request("/api/chat/unread-count", {}, token),
    getOrCreateConversation: (token, applicationId) => request("/api/chat/conversations", {method: "POST", body: JSON.stringify({ applicationId }),}, token),
    conversationMessages: (token, conversationId) => request(`/api/chat/conversations/${conversationId}/messages?limit=100`, {}, token),
    sendConversationMessage: (token, conversationId, text) => request(`/api/chat/conversations/${conversationId}/messages`, {method: "POST", body: JSON.stringify({ text }),}, token),
    sendConversationMedia: (token, conversationId, formData) => request(`/api/chat/conversations/${conversationId}/media`, {method: "POST", body: formData,}, token),
    priceOffers: (token, applicationId) => request(`/api/applications/${applicationId}/offers`, {}, token),
    submitPriceOffer: (token, applicationId, amount) => request(`/api/applications/${applicationId}/offers`, {method: "POST", body: JSON.stringify({ amount }),}, token),
    review: (token, jobId, body) => request(`/api/reviews/${jobId}`, { method: "POST", body: JSON.stringify(body) }, token),
    chat: (token, id) => request(`/api/chat/${id}`, {}, token),
    sendMessage: (token, id, text) => request(`/api/chat/${id}`, { method: "POST", body: JSON.stringify({ text }) }, token),
    wallet: (token) => request("/api/wallet/me", {}, token),
    transactions: (token) => request("/api/transactions/my", {}, token),
    myTransactions: (token) => request("/api/transactions/my", {}, token),
    fund: (token, amount) => request("/api/wallet/deposit", {method: "POST", body: JSON.stringify({ amount })}, token),
    verifyWalletFunding: (token, reference) => request("/api/wallet/deposit/verify", {method: "POST", body: JSON.stringify({ reference })}, token),
    withdraw: (token, amount) => request("/api/wallet/withdrawals", { method: "POST", body: JSON.stringify({ amount }) }, token),
    resolveBank: (token, accountNumber, bankCode) => request(`/api/wallet/banks/resolve?accountNumber=${encodeURIComponent(accountNumber)}&bankCode=${encodeURIComponent(bankCode)}`, {}, token),
    addBank: (token, body) => request("/api/wallet/banks", { method: "POST", body: JSON.stringify(body) }, token),
    notifications: (token) => request("/api/notifications", {}, token),
    markAllRead: (token) => request("/api/notifications/read-all", { method: "PATCH" }, token),
    markRead: (token, id) => request(`/api/notifications/${id}/read`, { method: "PATCH" }, token),
    saveFcmToken: (token, fcmToken) => request("/api/auth/fcm-token", { method: "POST", body: JSON.stringify({ token: fcmToken }) }, token),
    removeFcmToken: (token, fcmToken) => request("/api/auth/fcm-token", { method: "DELETE", body: JSON.stringify({ token: fcmToken }) }, token),
    artisanMe: (token) => request("/api/artisans/me", {}, token),
    createArtisan: (token, body) => request("/api/artisans/create", { method: "POST", body: JSON.stringify(body) }, token),
    updateArtisan: (token, body) => request("/api/artisans/update", { method: "PATCH", body: JSON.stringify(body) }, token),
    publicArtisans: (query = "") => request(`/api/artisans/public${query ? `?${query}` : ""}`),
    publicArtisan: (artisanId) => request(`/api/artisans/public/${encodeURIComponent(artisanId)}`),
    publicArtisanWorkShowcases: (artisanId, page = 1, limit = 10) => request(`/api/artisans/public/${encodeURIComponent(artisanId)}/work-showcases?page=${page}&limit=${limit}`),
    updateArtisanVisibility: (token, isPublic) => request("/api/artisans/me/visibility", { method: "PATCH", body: JSON.stringify({ isPublic }) }, token),
    artisanVerification: (token) => request("/api/artisans/me/verification", {}, token),
    submitArtisanVerification: (token, formData) => request("/api/artisans/me/verification", {method: "POST", body: formData,}, token),
    artisanPortfolio: (token) => request("/api/artisans/me/portfolio", {}, token),
    uploadArtisanPortfolio: (token, formData) => request("/api/artisans/me/portfolio", { method: "POST", body: formData }, token),
    deleteArtisanPortfolio: (token, mediaId) => request(`/api/artisans/me/portfolio/${encodeURIComponent(mediaId)}`, { method: "DELETE" }, token),
    // Artisan Verified Work
    myWorkShowcases: (token, page = 1, limit = 10) => request(`/api/work-showcases/mine?page=${page}&limit=${limit}`, {}, token),
    createWorkShowcase: (token, formData) => request("/api/work-showcases", { method: "POST", body: formData }, token),
    updateWorkShowcase: (token, showcaseId, formData) => request(`/api/work-showcases/${encodeURIComponent(showcaseId)}`, { method: "PATCH", body: formData }, token),
    requestWorkShowcaseConsent: (token, showcaseId) => request(`/api/work-showcases/${encodeURIComponent(showcaseId)}/request-consent`, { method: "POST" }, token),
    uploadArtisanProfilePhoto: (token, formData) => request("/api/artisans/me/profile-photo", {method: "POST", body: formData}, token),
    deleteArtisanProfilePhoto: (token) => request("/api/artisans/me/profile-photo", {method: "DELETE"}, token),
    uploadArtisanCoverPhoto: (token, formData) => request("/api/artisans/me/cover-photo", { method: "POST",  body: formData, }, token),
    deleteArtisanCoverPhoto: (token) => request("/api/artisans/me/cover-photo", {method: "DELETE",}, token),
    // Customer Verified Work Consent
    customerWorkConsentRequests: (token, page = 1, limit = 10) => request(`/api/work-showcases/customer/consent-requests?page=${page}&limit=${limit}`, {}, token),
    customerWorkConsentPreview: (token, showcaseId) => request(`/api/work-showcases/${encodeURIComponent(showcaseId)}/consent-preview`, {}, token),
    respondToWorkShowcaseConsent: (token, showcaseId, decision, reason = "") => request(`/api/work-showcases/${encodeURIComponent(showcaseId)}/consent`,
            {
                method: "POST",
                body: JSON.stringify({ decision, reason })
            },
            token
        ),
    releaseEscrow: (token, id) => request(`/api/escrow/${id}/release`, { method: "PATCH" }, token),
    disputeEscrow: (token, id, reason) => request(`/api/escrow/${id}/dispute`, { method: "PATCH", body: JSON.stringify({ reason }) }, token),
    resolveEscrow: (token, id, body) => request(`/api/escrow/${id}/resolve`, { method: "PATCH", body: JSON.stringify(body) }, token),

// Admin Endpoints
    adminGetUsers: (token, query = "") =>
        request(`/api/admin/users${query}`, {}, token),

    adminUpdateUserStatus: (token, userId, isActive) =>
        request(
            `/api/admin/users/${encodeURIComponent(userId)}/status`,
            {
                method: "PATCH",
                body: JSON.stringify({ isActive })
            },
            token
        ),

// Dashboard statistics
    adminDashboardStats: (token) =>
        request("/api/admin/dashboard-stats", {}, token),

// Artisan identity verification
    adminVerificationQueue: (token) =>
        request("/api/admin/verification", {}, token),

    adminVerificationDocument: (token, artisanId) =>
        request(
            `/api/admin/verification/${encodeURIComponent(artisanId)}/document`,
            {},
            token
        ),

    adminApproveVerification: (token, artisanId) =>
        request(
            `/api/admin/verification/${encodeURIComponent(artisanId)}/approve`,
            { method: "PATCH" },
            token
        ),

    adminRejectVerification: (token, artisanId, rejectionReason) =>
        request(
            `/api/admin/verification/${encodeURIComponent(artisanId)}/reject`,
            {
                method: "PATCH",
                body: JSON.stringify({ rejectionReason })
            },
            token
        ),
};

export function listOf(payload, keys) {
    if (Array.isArray(payload)) return payload;
    if (payload && typeof payload === "object") {
        for (const key of keys) if (Array.isArray(payload[key])) return payload[key];
        if (Array.isArray(payload.data)) return payload.data;
    }
    return [];
}

const TOKEN_KEY = "craftad_token";
const USER_KEY = "craftad_user";

export function loadSession() {
    if (typeof window === "undefined") return { token: null, user: null };
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token || token === "undefined" || token === "null") return { token: null, user: null };
    try {
        const user = JSON.parse(localStorage.getItem(USER_KEY) || "null");
        return { token, user };
    } catch {
        return { token: null, user: null };
    }
}

export function saveSession(token, user) {
    if (typeof window === "undefined") return;
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession() {
    if (typeof window === "undefined") return;
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
}