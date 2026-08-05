// Header & Session State Controller for Main Application Page (index.html)

document.addEventListener('DOMContentLoaded', async () => {
    const userAuthBtn = document.getElementById('userAuthBtn');
    const userAuthLabel = document.getElementById('userAuthLabel');

    if (!userAuthBtn || !userAuthLabel) return;

    function updateHeaderUI(session) {
        if (session && session.user) {
            const user = session.user;
            // Get user name from user_metadata or email prefix
            const fullName = user.user_metadata?.full_name;
            let displayName = "User";
            if (fullName) {
                // Get first name if available
                displayName = fullName.split(' ')[0];
            } else if (user.email) {
                displayName = user.email.split('@')[0];
            }

            userAuthLabel.textContent = `Hi, ${displayName}`;
            userAuthBtn.setAttribute('title', `Logged in as ${user.email}`);
            userAuthBtn.href = 'auth/login.html';
        } else {
            userAuthLabel.textContent = 'Sign In';
            userAuthBtn.setAttribute('title', 'Sign In or Register');
            userAuthBtn.href = 'auth/login.html';
        }
    }

    async function initSessionCheck() {
        if (!window.supabaseApp) return;

        // Check active session on load
        const session = await window.supabaseApp.getSession();
        updateHeaderUI(session);

        // Listen for realtime auth updates
        window.supabaseApp.onAuthStateChange((event, session) => {
            updateHeaderUI(session);
        });
    }

    // Run session check
    initSessionCheck();
});
