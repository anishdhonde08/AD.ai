// Supabase Configuration & Client Initialization

const SUPABASE_URL = "https://xzqpwpcddgtomqhdjaay.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_-2Ayd-BeOF0fX5eped75rQ_ye0nco4a";

// Helper to check if Supabase placeholder keys have been updated
function isSupabaseConfigured() {
    return SUPABASE_URL !== "YOUR_SUPABASE_URL" && SUPABASE_ANON_KEY !== "YOUR_SUPABASE_ANON_KEY" && SUPABASE_URL.trim() !== "" && SUPABASE_ANON_KEY.trim() !== "";
}

// Initialize Supabase Client (uses window.supabase from official CDN)
let supabaseClient = null;

function initSupabaseClient() {
    if (typeof window.supabase !== 'undefined' && window.supabase.createClient) {
        supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
        return supabaseClient;
    }
    return null;
}

// Try initial load
initSupabaseClient();

// Public auth helper library
window.supabaseApp = {
    get client() {
        if (!supabaseClient) {
            initSupabaseClient();
        }
        return supabaseClient;
    },
    isConfigured: isSupabaseConfigured,

    // Email & Password Sign Up
    async signUp(email, password, fullName) {
        const client = this.client;
        if (!client) throw new Error("Supabase SDK is not loaded.");
        if (!isSupabaseConfigured()) {
            throw new Error("Please configure YOUR_SUPABASE_URL and YOUR_SUPABASE_ANON_KEY in auth/js/supabase.js first.");
        }

        const { data, error } = await client.auth.signUp({
            email: email,
            password: password,
            options: {
                data: {
                    full_name: fullName
                }
            }
        });

        if (error) throw error;

        // Sync user profile into profiles table (even if email confirmation is required)
        if (data && data.user) {
            await this.ensureProfile({ user: data.user, user_metadata: { full_name: fullName } });
        }
        return data;
    },

    // Email & Password Sign In
    async signIn(email, password) {
        const client = this.client;
        if (!client) throw new Error("Supabase SDK is not loaded.");
        if (!isSupabaseConfigured()) {
            throw new Error("Please configure YOUR_SUPABASE_URL and YOUR_SUPABASE_ANON_KEY in auth/js/supabase.js first.");
        }

        const { data, error } = await client.auth.signInWithPassword({
            email: email,
            password: password
        });

        if (error) throw error;

        if (data && data.session) {
            await this.ensureProfile(data.session);
        }
        return data;
    },

    // Google Real OAuth
    async signInWithGoogle() {
        const client = this.client;
        if (!client) throw new Error("Supabase SDK is not loaded.");
        if (!isSupabaseConfigured()) {
            throw new Error("Please configure YOUR_SUPABASE_URL and YOUR_SUPABASE_ANON_KEY in auth/js/supabase.js first.");
        }

        const currentPath = window.location.pathname;
        const redirectPath = currentPath.includes('/auth/') 
            ? currentPath.substring(0, currentPath.lastIndexOf('/auth/')) + '/index.html'
            : currentPath;
        const redirectUrl = window.location.origin + redirectPath;

        const { data, error } = await client.auth.signInWithOAuth({
            provider: 'google',
            options: {
                redirectTo: redirectUrl
            }
        });

        if (error) throw error;
        return data;
    },

    // Sign Out
    async signOut() {
        const client = this.client;
        if (!client) throw new Error("Supabase SDK is not loaded.");
        if (!isSupabaseConfigured()) {
            return;
        }

        const { error } = await client.auth.signOut();
        if (error) throw error;
    },

    // Password Reset Email
    async resetPassword(email) {
        const client = this.client;
        if (!client) throw new Error("Supabase SDK is not loaded.");
        if (!isSupabaseConfigured()) {
            throw new Error("Please configure YOUR_SUPABASE_URL and YOUR_SUPABASE_ANON_KEY in auth/js/supabase.js first.");
        }

        const { data, error } = await client.auth.resetPasswordForEmail(email, {
            redirectTo: window.location.origin + window.location.pathname
        });

        if (error) throw error;
        return data;
    },

    // Fetch Current Active Session
    async getSession() {
        const client = this.client;
        if (!client || !isSupabaseConfigured()) return null;

        try {
            const { data, error } = await client.auth.getSession();
            if (error) {
                console.error("Supabase getSession error:", error);
                return null;
            }
            return data ? data.session : null;
        } catch (e) {
            console.error("Failed to get session:", e);
            return null;
        }
    },

    // Ensure Profile Syncs to public.profiles table
    async ensureProfile(sessionOrUser) {
        if (!sessionOrUser) return;
        const client = this.client;
        if (!client || !isSupabaseConfigured()) return;
        try {
            const user = sessionOrUser.user ? sessionOrUser.user : sessionOrUser;
            if (!user || !user.id) return;
            const meta = sessionOrUser.user_metadata || user.user_metadata || {};
            const fullName = meta.full_name || meta.name || (user.email ? user.email.split('@')[0] : "User");
            const avatarUrl = meta.avatar_url || meta.picture || null;
            const provider = user.app_metadata?.provider || 'email';
            await client.from('profiles').upsert({
                id: user.id,
                full_name: fullName,
                email: user.email,
                avatar_url: avatarUrl,
                provider: provider
            }, { onConflict: 'id' });
        } catch (e) {
            console.warn("Profile sync notice:", e);
        }
    },

    // Subscribe to Auth State Changes
    onAuthStateChange(callback) {
        const client = this.client;
        if (!client || !isSupabaseConfigured()) {
            return { unsubscribe: () => {} };
        }

        const { data: { subscription } } = client.auth.onAuthStateChange((event, session) => {
            if (session) {
                this.ensureProfile(session);
            }
            callback(event, session);
        });
        return subscription;
    }
};
