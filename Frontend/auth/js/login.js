// Main Authentication Controller (Supabase Auth)

document.addEventListener('DOMContentLoaded', async () => {
    // DOM Elements
    const tabLoginBtn = document.getElementById('tabLoginBtn');
    const tabRegisterBtn = document.getElementById('tabRegisterBtn');
    const loginForm = document.getElementById('loginForm');
    const registerForm = document.getElementById('registerForm');
    const authTabsHeader = document.getElementById('authTabsHeader');
    const socialDivider = document.getElementById('socialDivider');
    const socialGrid = document.getElementById('socialGrid');
    const activeSessionCard = document.getElementById('activeSessionCard');
    const sessionUserName = document.getElementById('sessionUserName');
    const sessionUserEmail = document.getElementById('sessionUserEmail');
    const logoutSessionBtn = document.getElementById('logoutSessionBtn');

    const googleLoginBtn = document.getElementById('googleLoginBtn');

    // Forgot Password Modal Elements
    const forgotPasswordBtn = document.getElementById('forgotPasswordBtn');
    const forgotModal = document.getElementById('forgotModal');
    const closeForgotModalBtn = document.getElementById('closeForgotModalBtn');
    const forgotForm = document.getElementById('forgotForm');
    const forgotEmailInput = document.getElementById('forgotEmailInput');

    // Toggle Password Visibility buttons
    document.querySelectorAll('.toggle-password-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const targetId = btn.getAttribute('data-target');
            const input = document.getElementById(targetId);
            if (!input) return;
            const icon = btn.querySelector('i');
            if (input.type === 'password') {
                input.type = 'text';
                icon.className = 'fa-regular fa-eye-slash';
            } else {
                input.type = 'password';
                icon.className = 'fa-regular fa-eye';
            }
        });
    });

    // Tab Switching Logic
    tabLoginBtn.addEventListener('click', () => {
        tabLoginBtn.classList.add('active');
        tabRegisterBtn.classList.remove('active');
        loginForm.classList.remove('hidden');
        registerForm.classList.add('hidden');
        clearAllErrors();
    });

    tabRegisterBtn.addEventListener('click', () => {
        tabRegisterBtn.classList.add('active');
        tabLoginBtn.classList.remove('active');
        registerForm.classList.remove('hidden');
        loginForm.classList.add('hidden');
        clearAllErrors();
    });

    // Modal Control
    forgotPasswordBtn.addEventListener('click', () => {
        forgotModal.classList.remove('hidden');
        forgotEmailInput.value = document.getElementById('loginEmail').value;
        clearFieldError('forgotEmailInput', 'forgotEmailError');
    });

    closeForgotModalBtn.addEventListener('click', () => {
        forgotModal.classList.add('hidden');
    });

    forgotModal.addEventListener('click', (e) => {
        if (e.target === forgotModal) {
            forgotModal.classList.add('hidden');
        }
    });

    // Client-side Validation Helper Functions
    function validateEmail(email) {
        const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return re.test(String(email).toLowerCase());
    }

    function showFieldError(inputId, errorId, message) {
        const input = document.getElementById(inputId);
        const errorEl = document.getElementById(errorId);
        if (input) input.classList.add('input-error');
        if (errorEl) {
            errorEl.innerHTML = `<i class="fa-solid fa-circle-exclamation"></i> ${message}`;
            errorEl.classList.remove('hidden');
        }
    }

    function clearFieldError(inputId, errorId) {
        const input = document.getElementById(inputId);
        const errorEl = document.getElementById(errorId);
        if (input) input.classList.remove('input-error');
        if (errorEl) {
            errorEl.textContent = '';
            errorEl.classList.add('hidden');
        }
    }

    function clearAllErrors() {
        document.querySelectorAll('.form-input').forEach(input => input.classList.remove('input-error'));
        document.querySelectorAll('.field-error-text').forEach(el => {
            el.textContent = '';
            el.classList.add('hidden');
        });
    }

    // Button Spinner Controls
    function setButtonLoading(btn, isLoading) {
        if (!btn) return;
        const spinner = btn.querySelector('.spinner-icon');
        const icon = btn.querySelector('.btn-icon');
        if (isLoading) {
            btn.disabled = true;
            if (spinner) spinner.classList.remove('hidden');
            if (icon) icon.classList.add('hidden');
        } else {
            btn.disabled = false;
            if (spinner) spinner.classList.add('hidden');
            if (icon) icon.classList.remove('hidden');
        }
    }

    // Check Active Session & Render State
    async function checkSessionState() {
        if (!window.supabaseApp) return;

        if (!window.supabaseApp.isConfigured()) {
            if (window.showToast) {
                window.showToast("Supabase is not configured yet. Please update YOUR_SUPABASE_URL and YOUR_SUPABASE_ANON_KEY in auth/js/supabase.js", "info", 6000);
            }
            return;
        }

        const session = await window.supabaseApp.getSession();
        updateAuthUI(session);
    }

    function updateAuthUI(session) {
        if (session && session.user) {
            const user = session.user;
            const name = user.user_metadata?.full_name || user.email?.split('@')[0] || "User";
            sessionUserName.textContent = name;
            sessionUserEmail.textContent = user.email || "";

            // Hide auth forms & show active session card
            loginForm.classList.add('hidden');
            registerForm.classList.add('hidden');
            authTabsHeader.classList.add('hidden');
            socialDivider.classList.add('hidden');
            socialGrid.classList.add('hidden');
            activeSessionCard.classList.remove('hidden');
        } else {
            // Show auth forms & hide active session card
            authTabsHeader.classList.remove('hidden');
            socialDivider.classList.remove('hidden');
            socialGrid.classList.remove('hidden');
            activeSessionCard.classList.add('hidden');

            if (tabLoginBtn.classList.contains('active')) {
                loginForm.classList.remove('hidden');
                registerForm.classList.add('hidden');
            } else {
                registerForm.classList.remove('hidden');
                loginForm.classList.add('hidden');
            }
        }
    }

    // Listen for Auth State Changes
    if (window.supabaseApp) {
        window.supabaseApp.onAuthStateChange((event, session) => {
            updateAuthUI(session);
        });
    }

    // Initial session check
    await checkSessionState();

    // Sign In Form Handler
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        clearAllErrors();

        const email = document.getElementById('loginEmail').value.trim();
        const password = document.getElementById('loginPassword').value;
        const submitBtn = document.getElementById('loginSubmitBtn');

        let isValid = true;

        if (!email) {
            showFieldError('loginEmail', 'loginEmailError', 'Email address is required');
            isValid = false;
        } else if (!validateEmail(email)) {
            showFieldError('loginEmail', 'loginEmailError', 'Please enter a valid email address');
            isValid = false;
        }

        if (!password) {
            showFieldError('loginPassword', 'loginPasswordError', 'Password is required');
            isValid = false;
        }

        if (!isValid) return;

        setButtonLoading(submitBtn, true);

        try {
            await window.supabaseApp.signIn(email, password);
            window.showToast("Signed in successfully!", "success", 3000);
            setTimeout(() => {
                window.location.href = '../index.html';
            }, 500);
        } catch (err) {
            console.error("Login failed:", err);
            window.showToast(err.message || "Failed to sign in. Please check your credentials.", "error", 4000);
            showFieldError('loginPassword', 'loginPasswordError', err.message || 'Invalid email or password');
        } finally {
            setButtonLoading(submitBtn, false);
        }
    });

    // Create Account Form Handler
    registerForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        clearAllErrors();

        const name = document.getElementById('registerName').value.trim();
        const email = document.getElementById('registerEmail').value.trim();
        const password = document.getElementById('registerPassword').value;
        const confirmPassword = document.getElementById('registerConfirmPassword').value;
        const submitBtn = document.getElementById('registerSubmitBtn');

        let isValid = true;

        if (!name) {
            showFieldError('registerName', 'registerNameError', 'Full name is required');
            isValid = false;
        }

        if (!email) {
            showFieldError('registerEmail', 'registerEmailError', 'Email address is required');
            isValid = false;
        } else if (!validateEmail(email)) {
            showFieldError('registerEmail', 'registerEmailError', 'Please enter a valid email address');
            isValid = false;
        }

        if (!password) {
            showFieldError('registerPassword', 'registerPasswordError', 'Password is required');
            isValid = false;
        } else if (password.length < 8) {
            showFieldError('registerPassword', 'registerPasswordError', 'Password must be at least 8 characters long');
            isValid = false;
        }

        if (!confirmPassword) {
            showFieldError('registerConfirmPassword', 'registerConfirmPasswordError', 'Please confirm your password');
            isValid = false;
        } else if (password !== confirmPassword) {
            showFieldError('registerConfirmPassword', 'registerConfirmPasswordError', 'Passwords do not match');
            isValid = false;
        }

        if (!isValid) return;

        setButtonLoading(submitBtn, true);

        try {
            const data = await window.supabaseApp.signUp(email, password, name);
            window.showToast("Account created successfully!", "success", 4000);
            
            if (data.session) {
                setTimeout(() => {
                    window.location.href = '../index.html';
                }, 1000);
            } else {
                window.showToast("Please check your email to confirm your account.", "info", 5000);
                tabLoginBtn.click();
            }
        } catch (err) {
            console.error("Registration failed:", err);
            window.showToast(err.message || "Registration failed.", "error", 4000);
            showFieldError('registerEmail', 'registerEmailError', err.message);
        } finally {
            setButtonLoading(submitBtn, false);
        }
    });

    // Real Google OAuth Handler
    googleLoginBtn.addEventListener('click', async () => {
        try {
            window.showToast("Connecting to Google...", "info", 3000);
            await window.supabaseApp.signInWithGoogle();
        } catch (err) {
            console.error("Google Auth error:", err);
            window.showToast(err.message || "Failed to start Google Sign-In.", "error", 4000);
        }
    });

    // Logout Handler
    logoutSessionBtn.addEventListener('click', async () => {
        try {
            await window.supabaseApp.signOut();
            window.showToast("Signed out successfully", "info", 3000);
            updateAuthUI(null);
        } catch (err) {
            console.error("Sign out error:", err);
            window.showToast(err.message || "Error signing out.", "error", 3000);
        }
    });

    // Reset Password Handler
    forgotForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        clearFieldError('forgotEmailInput', 'forgotEmailError');

        const email = forgotEmailInput.value.trim();
        const submitBtn = document.getElementById('forgotSubmitBtn');

        if (!email) {
            showFieldError('forgotEmailInput', 'forgotEmailError', 'Email address is required');
            return;
        } else if (!validateEmail(email)) {
            showFieldError('forgotEmailInput', 'forgotEmailError', 'Please enter a valid email address');
            return;
        }

        setButtonLoading(submitBtn, true);

        try {
            await window.supabaseApp.resetPassword(email);
            window.showToast("Password reset link sent to your email!", "success", 4000);
            forgotModal.classList.add('hidden');
        } catch (err) {
            console.error("Password reset error:", err);
            window.showToast(err.message || "Failed to send reset email.", "error", 4000);
            showFieldError('forgotEmailInput', 'forgotEmailError', err.message);
        } finally {
            setButtonLoading(submitBtn, false);
        }
    });
});
