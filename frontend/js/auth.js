/**
 * Delta Track - Authentication Module
 * Handles login, registration, and auth page interactions.
 */

// ═══ Page Load ═══
document.addEventListener('DOMContentLoaded', () => {
    // If already authenticated, redirect to dashboard
    if (api.isAuthenticated()) {
        window.location.href = 'dashboard.html';
        return;
    }
});

/**
 * Switch between Login and Register tabs.
 */
function switchAuthTab(tab) {
    const loginTab = document.getElementById('loginTab');
    const registerTab = document.getElementById('registerTab');
    const loginForm = document.getElementById('loginForm');
    const registerForm = document.getElementById('registerForm');
    const alertBanner = document.getElementById('authAlert');

    // Hide alert
    alertBanner.classList.remove('visible');

    if (tab === 'login') {
        loginTab.classList.add('active');
        registerTab.classList.remove('active');
        loginForm.style.display = 'block';
        registerForm.style.display = 'none';
    } else {
        registerTab.classList.add('active');
        loginTab.classList.remove('active');
        loginForm.style.display = 'none';
        registerForm.style.display = 'block';
    }
}

/**
 * Toggle password visibility.
 */
function togglePassword(inputId, btn) {
    const input = document.getElementById(inputId);
    if (input.type === 'password') {
        input.type = 'text';
        btn.textContent = '🙈';
    } else {
        input.type = 'password';
        btn.textContent = '👁';
    }
}

/**
 * Show alert banner on auth page.
 */
function showAuthAlert(message, type = 'error') {
    const banner = document.getElementById('authAlert');
    const icon = document.getElementById('authAlertIcon');
    const msg = document.getElementById('authAlertMessage');

    banner.className = `alert-banner visible ${type}`;
    icon.textContent = type === 'error' ? '⚠️' : '✅';
    msg.textContent = message;
}

/**
 * Handle login form submission.
 */
async function handleLogin(event) {
    event.preventDefault();
    
    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;
    const btn = document.getElementById('loginBtn');

    btn.disabled = true;
    btn.innerHTML = '<div class="spinner"></div> Signing in...';

    try {
        await api.login(email, password);
        showAuthAlert('Login successful! Redirecting...', 'success');
        
        setTimeout(() => {
            window.location.href = 'dashboard.html';
        }, 500);
    } catch (error) {
        showAuthAlert(error.message);
    } finally {
        btn.disabled = false;
        btn.innerHTML = '<span>Sign In</span>';
    }
}

/**
 * Handle registration form submission.
 */
async function handleRegister(event) {
    event.preventDefault();

    const fullName = document.getElementById('regFullName').value.trim();
    const username = document.getElementById('regUsername').value.trim();
    const email = document.getElementById('regEmail').value.trim();
    const password = document.getElementById('regPassword').value;
    const btn = document.getElementById('registerBtn');

    btn.disabled = true;
    btn.innerHTML = '<div class="spinner"></div> Creating account...';

    try {
        await api.register(email, username, password, fullName || null);
        showAuthAlert('Account created successfully! Redirecting...', 'success');

        setTimeout(() => {
            window.location.href = 'dashboard.html';
        }, 500);
    } catch (error) {
        showAuthAlert(error.message);
    } finally {
        btn.disabled = false;
        btn.innerHTML = '<span>Create Account</span>';
    }
}
