/**
 * Delta Track - API Client Module
 * Handles all HTTP communication with the FastAPI backend.
 * Manages JWT tokens, request/response handling, and error management.
 */

const API_BASE_URL = 'http://localhost:8000/api';

class DeltaTrackAPI {
    constructor() {
        this.baseUrl = API_BASE_URL;
        this.token = localStorage.getItem('dt_token');
    }

    /**
     * Get authorization headers with JWT token.
     */
    getHeaders(includeAuth = true) {
        const headers = {
            'Content-Type': 'application/json',
        };
        if (includeAuth && this.token) {
            headers['Authorization'] = `Bearer ${this.token}`;
        }
        return headers;
    }

    /**
     * Store JWT token and user data in localStorage.
     */
    setAuth(token, user) {
        this.token = token;
        localStorage.setItem('dt_token', token);
        localStorage.setItem('dt_user', JSON.stringify(user));
    }

    /**
     * Clear stored authentication data.
     */
    clearAuth() {
        this.token = null;
        localStorage.removeItem('dt_token');
        localStorage.removeItem('dt_user');
    }

    /**
     * Get stored user data.
     */
    getUser() {
        const data = localStorage.getItem('dt_user');
        return data ? JSON.parse(data) : null;
    }

    /**
     * Check if user is authenticated.
     */
    isAuthenticated() {
        return !!this.token;
    }

    /**
     * Generic fetch wrapper with error handling.
     */
    async request(endpoint, options = {}) {
        const url = `${this.baseUrl}${endpoint}`;
        const config = {
            headers: this.getHeaders(options.auth !== false),
            ...options,
        };

        try {
            const response = await fetch(url, config);
            
            if (response.status === 401) {
                this.clearAuth();
                window.location.href = 'index.html';
                throw new Error('Session expired. Please login again.');
            }

            const data = await response.json();
            
            if (!response.ok) {
                throw new Error(data.detail || `Request failed with status ${response.status}`);
            }

            return data;
        } catch (error) {
            if (error.message === 'Failed to fetch') {
                throw new Error('Cannot connect to server. Please ensure the backend is running.');
            }
            throw error;
        }
    }

    // ═══ Authentication Endpoints ═══

    async register(email, username, password, fullName = null) {
        const body = { email, username, password };
        if (fullName) body.full_name = fullName;

        const data = await this.request('/auth/register', {
            method: 'POST',
            body: JSON.stringify(body),
            auth: false,
        });

        this.setAuth(data.access_token, data.user);
        return data;
    }

    async login(email, password) {
        const data = await this.request('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ email, password }),
            auth: false,
        });

        this.setAuth(data.access_token, data.user);
        return data;
    }

    async getProfile() {
        return this.request('/auth/me');
    }

    async updateProfile(data) {
        return this.request('/auth/me', {
            method: 'PUT',
            body: JSON.stringify(data),
        });
    }

    async changePassword(currentPassword, newPassword) {
        return this.request('/auth/change-password', {
            method: 'POST',
            body: JSON.stringify({
                current_password: currentPassword,
                new_password: newPassword,
            }),
        });
    }

    // ═══ Product Endpoints ═══

    async addProduct(productData) {
        return this.request('/products/', {
            method: 'POST',
            body: JSON.stringify(productData),
        });
    }

    async getProducts(page = 1, perPage = 50, statusFilter = null, search = null) {
        let url = `/products/?page=${page}&per_page=${perPage}`;
        if (statusFilter) url += `&status_filter=${statusFilter}`;
        if (search) url += `&search=${encodeURIComponent(search)}`;
        return this.request(url);
    }

    async getProduct(productId) {
        return this.request(`/products/${productId}`);
    }

    async updateProduct(productId, data) {
        return this.request(`/products/${productId}`, {
            method: 'PUT',
            body: JSON.stringify(data),
        });
    }

    async deleteProduct(productId) {
        return this.request(`/products/${productId}`, {
            method: 'DELETE',
        });
    }

    async scrapeProduct(productId) {
        return this.request(`/products/${productId}/scrape`, {
            method: 'POST',
        });
    }

    async getPriceHistory(productId, limit = 100) {
        return this.request(`/products/${productId}/history?limit=${limit}`);
    }

    // ═══ Dashboard Endpoints ═══

    async getDashboardStats() {
        return this.request('/dashboard/stats');
    }

    async getSchedulerStatus() {
        return this.request('/dashboard/scheduler/status');
    }

    async getRecentActivity(limit = 10) {
        return this.request(`/dashboard/recent-activity?limit=${limit}`);
    }
}

// Global API instance
const api = new DeltaTrackAPI();
