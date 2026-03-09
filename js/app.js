/* ============================================================
   GenDesk Enterprise Support - Core Application JS
   ============================================================ */

'use strict';

// ── API Base ──────────────────────────────────────────────────
const API = {
    // Automatically detect base URL to handle different ports/environments
    base: '/api/',

    async request(endpoint, options = {}) {
        const url = this.base + endpoint;
        const defaults = {
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
        };
        // Don't set Content-Type for FormData
        if (options.body instanceof FormData) {
            delete defaults.headers['Content-Type'];
        }
        try {
            const res = await fetch(url, { ...defaults, ...options });
            if (!res.ok) {
                console.error(`API Error: ${res.status} ${res.statusText} on ${url}`);
            }
            const contentType = res.headers.get('content-type');
            if (contentType && contentType.includes('application/json')) {
                return await res.json();
            } else {
                const text = await res.text();
                console.error('Expected JSON but got:', text.substring(0, 100));
                return { success: false, error: `API returned non-JSON response (${res.status})` };
            }
        } catch (e) {
            console.error('Fetch error:', e);
            return { success: false, error: 'Network error. Please try again.' };
        }
    },

    get(endpoint) { return this.request(endpoint); },
    post(endpoint, data) { return this.request(endpoint, { method: 'POST', body: JSON.stringify(data) }); },
    put(endpoint, data) { return this.request(endpoint, { method: 'PUT', body: JSON.stringify(data) }); },
    delete(endpoint) { return this.request(endpoint, { method: 'DELETE' }); },
    upload(endpoint, formData) { return this.request(endpoint, { method: 'POST', body: formData }); },
};

// ── Toast Notifications ────────────────────────────────────────
const Toast = {
    container: null,

    init() {
        this.container = document.getElementById('toast-container');
        if (!this.container) {
            this.container = document.createElement('div');
            this.container.id = 'toast-container';
            this.container.className = 'toast-container';
            document.body.appendChild(this.container);
        }
    },

    show(msg, type = 'info', duration = 3500) {
        const icons = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.innerHTML = `<span>${icons[type] || '💬'}</span><span>${msg}</span>`;
        this.container.appendChild(toast);
        setTimeout(() => {
            toast.style.animation = 'slideInRight .3s ease reverse';
            setTimeout(() => toast.remove(), 300);
        }, duration);
    },

    success(msg) { this.show(msg, 'success'); },
    error(msg) { this.show(msg, 'error'); },
    warning(msg) { this.show(msg, 'warning'); },
    info(msg) { this.show(msg, 'info'); },
};

// ── Auth Manager ───────────────────────────────────────────────
const Auth = {
    user: null,

    async check() {
        const res = await API.get('session');
        if (res.success) {
            this.user = res.data;
            return true;
        }
        return false;
    },

    async login(email, password) {
        const res = await API.post('login', { email, password });
        if (res.success) {
            this.user = res.data;
            return { ok: true };
        }
        return { ok: false, error: res.error };
    },

    async logout() {
        await API.get('logout');
        this.user = null;
        window.location.href = 'login.html';
    },

    redirect() {
        if (!this.user) return window.location.href = 'login.html';
        const role = this.user.role;
        if (role === 'admin') return window.location.href = 'admin.html';
        if (role === 'agent') return window.location.href = 'agent.html';
        if (role === 'customer') return window.location.href = 'customer.html';
    },

    initials(name = '') {
        return name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
    },
};

// ── Ticket Manager ─────────────────────────────────────────────
const Tickets = {
    current: null,

    statusBadge(status) {
        const map = { open: 'badge-open', pending: 'badge-pending', resolved: 'badge-resolved', closed: 'badge-closed' };
        return `<span class="badge ${map[status] || ''}">${status}</span>`;
    },

    priorityBadge(priority) {
        const icons = { low: '🔵', medium: '🟡', high: '🟠', urgent: '🔴' };
        const map = { low: 'badge-low', medium: 'badge-medium', high: 'badge-high', urgent: 'badge-urgent' };
        return `<span class="badge ${map[priority] || ''}">${icons[priority] || ''} ${priority}</span>`;
    },

    timeAgo(dateStr) {
        const date = new Date(dateStr.replace(' ', 'T'));
        const secs = Math.floor((Date.now() - date) / 1000);
        if (secs < 60) return 'just now';
        if (secs < 3600) return Math.floor(secs / 60) + 'm ago';
        if (secs < 86400) return Math.floor(secs / 3600) + 'h ago';
        return Math.floor(secs / 86400) + 'd ago';
    },

    formatDate(dateStr) {
        if (!dateStr) return '—';
        return new Date(dateStr.replace(' ', 'T')).toLocaleDateString('en-US', {
            year: 'numeric', month: 'short', day: 'numeric',
            hour: '2-digit', minute: '2-digit'
        });
    },

    renderTicketRow(t) {
        return `
    <tr class="ticket-row" data-id="${t.id}" onclick="Tickets.openTicket('${t.id}')">
      <td><span class="ticket-number">${t.ticket_number}</span></td>
      <td>
        <div class="font-bold truncate" style="max-width:300px">${escapeHtml(t.subject)}</div>
        <div class="text-xs text-gray mt-1">${escapeHtml(t.customer_name)}</div>
      </td>
      <td>${this.priorityBadge(t.priority)}</td>
      <td>${this.statusBadge(t.status)}</td>
      <td><span class="text-sm text-gray">${t.agent_name || '<span class="text-xs">Unassigned</span>'}</span></td>
      <td>
        <div class="text-sm text-gray">${this.timeAgo(t.updated_at)}</div>
        <div class="text-xs text-gray">${t.message_count} msg</div>
      </td>
    </tr>`;
    },

    async openTicket(id) {
        window.location.href = `ticket.html?id=${id}`;
    },
};

// ── Notification Manager ───────────────────────────────────────
const Notifs = {
    unread: 0,
    data: [],

    async load() {
        const res = await API.get('get-notifications?limit=15');
        if (res.success) {
            this.data = res.data.notifications;
            this.unread = res.data.unread;
            this.updateBadge();
        }
    },

    updateBadge() {
        const dot = document.querySelector('.notif-dot');
        if (dot) dot.style.display = this.unread > 0 ? 'block' : 'none';
        const badge = document.getElementById('notif-badge');
        if (badge) badge.textContent = this.unread > 0 ? this.unread : '';
    },

    renderPanel() {
        const type2icon = { reply: '💬', assigned: '📋', new_ticket: '🎫', resolved: '✅', status_change: '🔄', info: 'ℹ️' };
        if (this.data.length === 0) {
            return `<div class="empty-state" style="padding:32px"><div class="empty-icon">🔔</div><p>No notifications yet</p></div>`;
        }
        return this.data.map(n => `
      <div class="notif-item ${n.is_read == 0 ? 'unread' : ''}" onclick="Notifs.gotoTicket(${n.ticket_id})">
        <div class="notif-icon ${n.type}">${type2icon[n.type] || 'ℹ️'}</div>
        <div class="notif-text">
          <div class="notif-msg">${escapeHtml(n.message)}</div>
          <div class="notif-time">${Tickets.timeAgo(n.created_at)}</div>
        </div>
      </div>
    `).join('');
    },

    async gotoTicket(ticketId) {
        if (ticketId) window.location.href = `ticket.html?id=${ticketId}`;
    },

    async markAllRead() {
        await API.get('get-notifications?mark_read=1');
        this.unread = 0;
        this.data.forEach(n => n.is_read = 1);
        this.updateBadge();
        this.refreshPanel();
    },

    refreshPanel() {
        const body = document.querySelector('.notif-panel .notif-list');
        if (body) body.innerHTML = this.renderPanel();
    },
};

// ── Sidebar Navigation ─────────────────────────────────────────
function initSidebar() {
    const path = window.location.pathname;
    document.querySelectorAll('.nav-item').forEach(item => {
        const href = item.getAttribute('data-href') || item.href;
        if (href && path.includes(href)) {
            item.classList.add('active');
        }
    });
}

// ── Notifications Dropdown ─────────────────────────────────────
function initNotifDropdown() {
    const btn = document.getElementById('notif-btn');
    if (!btn) return;

    btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        let panel = document.getElementById('notif-panel');
        if (panel) { panel.remove(); return; }

        panel = document.createElement('div');
        panel.id = 'notif-panel';
        panel.className = 'notif-panel';
        panel.innerHTML = `
      <div class="notif-header">
        <span class="notif-title">🔔 Notifications</span>
        <button class="btn btn-ghost btn-sm" onclick="Notifs.markAllRead()">Mark all read</button>
      </div>
      <div class="notif-list">${Notifs.renderPanel()}</div>
    `;
        btn.parentElement.style.position = 'relative';
        btn.parentElement.appendChild(panel);
    });

    document.addEventListener('click', () => {
        document.getElementById('notif-panel')?.remove();
    });
}

// ── Modal Helper ───────────────────────────────────────────────
const Modal = {
    open(html) {
        const overlay = document.createElement('div');
        overlay.className = 'modal-overlay';
        overlay.id = 'modal-overlay';
        overlay.innerHTML = html;
        document.body.appendChild(overlay);
        overlay.addEventListener('click', e => {
            if (e.target === overlay) this.close();
        });
    },

    close() {
        document.getElementById('modal-overlay')?.remove();
    },
};

// ── Utility Functions ──────────────────────────────────────────
function escapeHtml(str) {
    if (!str) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function debounce(fn, delay = 300) {
    let timer;
    return (...args) => { clearTimeout(timer); timer = setTimeout(() => fn(...args), delay); };
}

function getParam(key) {
    return new URLSearchParams(window.location.search).get(key);
}

function formatFileSize(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

function buildUserAvatar(name, size = '') {
    return `<div class="avatar ${size}" style="background:${stringToColor(name)}">${Auth.initials(name)}</div>`;
}

function stringToColor(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) hash = str.charCodeAt(i) + ((hash << 5) - hash);
    const h = Math.abs(hash) % 360;
    return `hsl(${h}, 65%, 45%)`;
}

// ── Dashboard Charts (lightweight vanilla) ────────────────────
const Charts = {
    donut(canvasId, labels, values, colors) {
        const canvas = document.getElementById(canvasId);
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const total = values.reduce((a, b) => a + b, 0);
        if (total === 0) return;
        let startAngle = -Math.PI / 2;
        const cx = canvas.width / 2, cy = canvas.height / 2;
        const outer = Math.min(cx, cy) - 8;
        const inner = outer * 0.6;

        colors.forEach((color, i) => {
            const slice = (values[i] / total) * Math.PI * 2;
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.arc(cx, cy, outer, startAngle, startAngle + slice);
            ctx.closePath();
            ctx.fillStyle = color;
            ctx.fill();
            startAngle += slice;
        });

        // Donut hole
        ctx.beginPath();
        ctx.arc(cx, cy, inner, 0, Math.PI * 2);
        ctx.fillStyle = '#fff';
        ctx.fill();

        // Center text
        ctx.fillStyle = '#1F2937';
        ctx.font = 'bold 20px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(total, cx, cy - 8);
        ctx.font = '11px Inter, sans-serif';
        ctx.fillStyle = '#6B7280';
        ctx.fillText('Total', cx, cy + 12);
    },

    bar(canvasId, labels, values, color = '#4F46E5') {
        const canvas = document.getElementById(canvasId);
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const W = canvas.width, H = canvas.height;
        const pad = { top: 10, right: 10, bottom: 30, left: 32 };
        const max = Math.max(...values, 1);
        const barW = (W - pad.left - pad.right) / labels.length - 4;

        ctx.clearRect(0, 0, W, H);
        ctx.fillStyle = '#F9FAFB';
        ctx.fillRect(0, 0, W, H);

        labels.forEach((label, i) => {
            const x = pad.left + i * ((W - pad.left - pad.right) / labels.length);
            const barH = ((values[i] / max) * (H - pad.top - pad.bottom));
            const y = H - pad.bottom - barH;

            // Bar
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.roundRect(x + 2, y, barW, barH, [4, 4, 0, 0]);
            ctx.fill();

            // Label
            ctx.fillStyle = '#6B7280';
            ctx.font = '10px Inter, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(label.slice(5), x + barW / 2 + 2, H - 8);

            // Value
            if (values[i] > 0) {
                ctx.fillStyle = '#374151';
                ctx.font = 'bold 10px Inter, sans-serif';
                ctx.fillText(values[i], x + barW / 2 + 2, y - 4);
            }
        });
    },
};

// ── App Init ───────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
    Toast.init();

    const page = document.body.dataset.page;
    const publicPages = ['login', 'register', 'help'];

    if (publicPages.includes(page)) {
        // Init public page logic
        initPublicPage(page);
        return;
    }

    // Check authentication
    const authed = await Auth.check();
    if (!authed) {
        window.location.href = 'login.html';
        return;
    }

    // Set user info in sidebar
    const nameEl = document.getElementById('sidebar-user-name');
    const roleEl = document.getElementById('sidebar-user-role');
    const avatarEl = document.getElementById('sidebar-user-avatar');
    if (nameEl) nameEl.textContent = Auth.user.name;
    if (roleEl) roleEl.textContent = Auth.user.role;
    if (avatarEl) avatarEl.textContent = Auth.initials(Auth.user.name);

    // Load notifications
    await Notifs.load();
    initNotifDropdown();
    initSidebar();

    // Start notification polling
    setInterval(() => Notifs.load(), 30000);

    // Logout button
    document.getElementById('logout-btn')?.addEventListener('click', () => Auth.logout());

    // Route to page-specific init
    if (page) {
        const initFn = window[`init_${page}`];
        if (typeof initFn === 'function') initFn();
    }
});

// ── Public Page Initializers ───────────────────────────────────
function initPublicPage(page) {
    if (page === 'login') initLoginPage();
    if (page === 'register') initRegisterPage();
    if (page === 'help') initHelpPage();
}

function initLoginPage() {
    const form = document.getElementById('login-form');
    if (!form) return;
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = form.querySelector('[type=submit]');
        const email = form.email.value;
        const pass = form.password.value;
        btn.disabled = true;
        btn.textContent = 'Signing in…';
        const result = await Auth.login(email, pass);
        if (result.ok) {
            Toast.success('Welcome back!');
            setTimeout(() => Auth.redirect(), 500);
        } else {
            Toast.error(result.error || 'Login failed');
            btn.disabled = false;
            btn.textContent = 'Sign In';
        }
    });
}

function initRegisterPage() {
    const form = document.getElementById('register-form');
    if (!form) return;
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = form.querySelector('[type=submit]');
        const data = {
            name: form.name.value,
            email: form.email.value,
            password: form.password.value,
            phone: form.phone?.value || '',
        };
        if (data.password !== form.confirm_password?.value) {
            Toast.error('Passwords do not match'); return;
        }
        btn.disabled = true; btn.textContent = 'Creating account…';
        const res = await API.post('register', data);
        if (res.success) {
            Toast.success('Account created! Redirecting…');
            setTimeout(() => window.location.href = 'customer.html', 800);
        } else {
            Toast.error(res.error || 'Registration failed');
            btn.disabled = false; btn.textContent = 'Create Account';
        }
    });
}

async function initHelpPage() {
    await loadKBArticles();
    const search = document.getElementById('kb-search');
    if (search) {
        search.addEventListener('input', debounce(() => loadKBArticles(search.value), 400));
    }
}

async function loadKBArticles(q = '', cat = '') {
    const grid = document.getElementById('kb-grid');
    if (!grid) return;
    grid.innerHTML = '<div class="loading-state"><div class="loading-spinner"></div><p>Loading articles…</p></div>';
    const params = new URLSearchParams({ limit: 12 });
    if (q) params.append('search', q);
    if (cat) params.append('category', cat);
    const res = await API.get('knowledge-base?' + params);
    if (!res.success) { grid.innerHTML = '<div class="empty-state"><p>Failed to load articles.</p></div>'; return; }

    const { articles, categories } = res.data;

    // Render categories
    const catBar = document.getElementById('kb-categories');
    if (catBar && categories) {
        catBar.innerHTML = `
      <span class="filter-chip active" onclick="loadKBArticles('','')">All</span>
      ${categories.map(c => `<span class="filter-chip" onclick="loadKBArticles('','${c}')">${c}</span>`).join('')}
    `;
    }

    if (articles.length === 0) {
        grid.innerHTML = '<div class="empty-state"><div class="empty-icon">📚</div><h3>No articles found</h3><p>Try a different search term.</p></div>';
        return;
    }

    grid.innerHTML = articles.map(a => `
    <div class="kb-card" onclick="openKBArticle(${a.id})">
      <div class="kb-category">${a.category}</div>
      <div class="kb-title">${escapeHtml(a.title)}</div>
      <div class="kb-excerpt">${a.excerpt?.replace(/<[^>]*>/g, '') || ''}</div>
      <div class="kb-meta">
        <span>👁 ${a.views}</span>
        <span>📅 ${new Date(a.created_at).toLocaleDateString()}</span>
      </div>
    </div>
  `).join('');
}

async function openKBArticle(id) {
    const res = await API.get(`knowledge-base?id=${id}`);
    if (!res.success) { Toast.error('Could not load article'); return; }
    const a = res.data.article;
    Modal.open(`
    <div class="modal" style="max-width:720px">
      <div class="modal-header">
        <div>
          <div style="font-size:.75rem;color:var(--primary);font-weight:600;margin-bottom:4px">${a.category}</div>
          <div class="modal-title">${escapeHtml(a.title)}</div>
        </div>
        <button class="modal-close" onclick="Modal.close()">✕</button>
      </div>
      <div class="modal-body" style="line-height:1.7">${a.content}</div>
    </div>
  `);
}

// ── Responsive Sidebar (shared across all app pages) ───────────
const Sidebar = {
    _el: null,
    _overlay: null,
    _hamBtn: null,
    _BREAK: 768,

    init() {
        this._el = document.getElementById('sidebar');
        this._overlay = document.getElementById('sidebar-overlay');
        this._hamBtn = document.getElementById('hamburger-btn');
        if (!this._el) return;

        // Close when clicking any nav item on mobile
        this._el.querySelectorAll('.nav-item').forEach(item => {
            item.addEventListener('click', () => {
                if (window.innerWidth <= this._BREAK) this.close();
            });
        });

        // ESC key
        document.addEventListener('keydown', e => {
            if (e.key === 'Escape') this.close();
        });

        // Resize back to desktop — clean up
        window.addEventListener('resize', () => {
            if (window.innerWidth > this._BREAK) this.close();
        });
    },

    open() {
        this._el?.classList.add('open');
        this._overlay?.classList.add('visible');
        this._hamBtn?.classList.add('is-open');
        document.body.style.overflow = 'hidden';
    },

    close() {
        this._el?.classList.remove('open');
        this._overlay?.classList.remove('visible');
        this._hamBtn?.classList.remove('is-open');
        document.body.style.overflow = '';
    },

    toggle() {
        this._el?.classList.contains('open') ? this.close() : this.open();
    },
};

