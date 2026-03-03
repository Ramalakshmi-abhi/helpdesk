/* ============================================================
   GenDesk Live Chat Widget - widget.js
   Embeddable: <script src="widget.js"></script>
   ============================================================ */

(function () {
    'use strict';

    const GDWidget = {
        isOpen: false,
        messages: [],
        sessionKey: 'gd_chat_session',
        visitorName: '',
        visitorEmail: '',
        stage: 'intro', // intro | chat

        styles: `
      #gd-widget-btn {
        position: fixed; bottom: 24px; right: 24px;
        width: 56px; height: 56px; border-radius: 50%;
        background: linear-gradient(135deg, #4F46E5, #06B6D4);
        border: none; cursor: pointer; display: flex;
        align-items: center; justify-content: center;
        font-size: 1.5rem; color: #fff; z-index: 9990;
        box-shadow: 0 8px 24px rgba(79,70,229,.4);
        transition: transform .2s, box-shadow .2s;
        animation: gd-pulse 2s infinite;
      }
      #gd-widget-btn:hover { transform: scale(1.1); box-shadow: 0 12px 32px rgba(79,70,229,.5); }
      @keyframes gd-pulse {
        0%,100% { box-shadow: 0 8px 24px rgba(79,70,229,.4); }
        50% { box-shadow: 0 8px 32px rgba(79,70,229,.6); }
      }
      #gd-badge {
        position: absolute; top: -4px; right: -4px;
        background: #EF4444; border-radius: 50%;
        width: 18px; height: 18px; font-size: .65rem;
        font-weight: 700; color: #fff;
        display: flex; align-items: center; justify-content: center;
        border: 2px solid #fff;
      }
      #gd-chat-window {
        position: fixed; bottom: 92px; right: 24px;
        width: 360px; height: 520px; background: #fff;
        border-radius: 20px;
        box-shadow: 0 20px 60px rgba(0,0,0,.2);
        z-index: 9989; display: flex; flex-direction: column;
        overflow: hidden; border: 1px solid #E5E7EB;
        font-family: Inter, system-ui, sans-serif;
        animation: gd-appear .25s cubic-bezier(.175,.885,.32,1.275);
      }
      @keyframes gd-appear {
        from { opacity:0; transform: scale(.8) translateY(20px); }
        to { opacity:1; transform: scale(1) translateY(0); }
      }
      .gd-header {
        background: linear-gradient(135deg, #4F46E5, #06B6D4);
        padding: 16px; color: #fff; display: flex; gap: 12px; align-items: center;
      }
      .gd-avatar { width:42px;height:42px;border-radius:50%;background:rgba(255,255,255,.2);display:flex;align-items:center;justify-content:center;font-size:1.25rem; }
      .gd-header-info { flex:1; }
      .gd-header-title { font-weight:700;font-size:.95rem; }
      .gd-header-sub { font-size:.75rem;opacity:.8; }
      .gd-header-close { background:none;border:none;color:rgba(255,255,255,.7);font-size:1.25rem;cursor:pointer;width:28px;height:28px;display:flex;align-items:center;justify-content:center;border-radius:6px;transition:all .15s; }
      .gd-header-close:hover { background:rgba(255,255,255,.2);color:#fff; }
      .gd-body { flex:1;overflow-y:auto;padding:16px;display:flex;flex-direction:column;gap:12px;scroll-behavior:smooth; }
      .gd-msg { display:flex;flex-direction:column; }
      .gd-msg.gd-bot { align-items:flex-start; }
      .gd-msg.gd-user { align-items:flex-end; }
      .gd-bubble { padding:10px 14px;border-radius:16px;font-size:.825rem;line-height:1.5;max-width:82%; }
      .gd-bot .gd-bubble { background:#F3F4F6;color:#1F2937;border-bottom-left-radius:4px; }
      .gd-user .gd-bubble { background:linear-gradient(135deg,#4F46E5,#06B6D4);color:#fff;border-bottom-right-radius:4px; }
      .gd-time { font-size:.65rem;color:#9CA3AF;margin-top:4px;padding:0 4px; }
      .gd-intro { padding:16px;background:#F9FAFB;border-bottom:1px solid #E5E7EB; }
      .gd-intro label { font-size:.75rem;font-weight:600;color:#374151;display:block;margin-bottom:4px; }
      .gd-intro input { width:100%;padding:8px 12px;border:1.5px solid #D1D5DB;border-radius:8px;font-size:.825rem;outline:none;font-family:inherit;transition:border-color .15s; }
      .gd-intro input:focus { border-color:#4F46E5; }
      .gd-start-btn { width:100%;margin-top:10px;padding:10px;background:linear-gradient(135deg,#4F46E5,#06B6D4);color:#fff;border:none;border-radius:10px;font-size:.875rem;font-weight:600;cursor:pointer;font-family:inherit;transition:opacity .15s; }
      .gd-start-btn:hover { opacity:.9; }
      .gd-footer { padding:10px;border-top:1px solid #E5E7EB;display:flex;gap:8px; }
      .gd-input { flex:1;padding:9px 12px;border:1.5px solid #D1D5DB;border-radius:10px;font-size:.825rem;outline:none;font-family:inherit;transition:border-color .15s; }
      .gd-input:focus { border-color:#4F46E5; }
      .gd-send { width:36px;height:36px;background:linear-gradient(135deg,#4F46E5,#06B6D4);border:none;border-radius:10px;color:#fff;cursor:pointer;display:flex;align-items:center;justify-content:center;font-size:.9rem;flex-shrink:0;transition:opacity .15s; }
      .gd-send:hover { opacity:.85; }
      .gd-typing { display:flex;align-items:center;gap:4px;padding:8px 0; }
      .gd-typing span { width:8px;height:8px;border-radius:50%;background:#D1D5DB;animation:gd-bounce .9s infinite; }
      .gd-typing span:nth-child(2) { animation-delay:.2s; }
      .gd-typing span:nth-child(3) { animation-delay:.4s; }
      @keyframes gd-bounce { 0%,80%,100%{transform:scale(.5)} 40%{transform:scale(1)} }
      .gd-ticket-created { background:linear-gradient(135deg,#D1FAE5,#A7F3D0);border:1px solid #10B981;border-radius:12px;padding:12px;text-align:center;font-size:.8rem;color:#065F46; }
      .gd-ticket-created strong { display:block;font-size:.95rem;margin-bottom:4px; }
      @media (max-width:480px) { #gd-chat-window { width:calc(100vw - 32px); right:16px; } }
    `,

        botReplies: [
            "Thanks for reaching out! I'm looking into this for you. 🔍",
            "That's a great question! Let me check our knowledge base.",
            "I understand your concern. A support agent will follow up shortly.",
            "I've noted your message. Creating a support ticket for you now…",
            "Your request has been logged. Expected response time: within 24 hours. ✅",
        ],

        init() {
            // Inject styles
            const style = document.createElement('style');
            style.textContent = this.styles;
            document.head.appendChild(style);

            // Create button
            const btn = document.createElement('button');
            btn.id = 'gd-widget-btn';
            btn.setAttribute('aria-label', 'Open support chat');
            btn.innerHTML = '💬<span id="gd-badge" style="display:none">1</span>';
            btn.addEventListener('click', () => this.toggle());
            document.body.appendChild(btn);

            // Show badge after 3s
            setTimeout(() => {
                const badge = document.getElementById('gd-badge');
                if (badge) badge.style.display = 'flex';
            }, 3000);
        },

        toggle() {
            this.isOpen ? this.close() : this.open();
        },

        open() {
            this.isOpen = true;
            document.getElementById('gd-badge').style.display = 'none';
            const win = document.createElement('div');
            win.id = 'gd-chat-window';
            win.innerHTML = this.renderWindow();
            document.body.appendChild(win);

            if (this.stage === 'chat') {
                this.renderMessages();
                this.focusInput();
            } else {
                win.querySelector('#gd-name-input')?.focus();
            }

            // Handle enter key on start form
            win.querySelector('#gd-visitor-form')?.addEventListener('submit', (e) => {
                e.preventDefault();
                this.startChat();
            });

            // Handle send
            win.querySelector('#gd-send-btn')?.addEventListener('click', () => this.sendMessage());
            win.querySelector('#gd-msg-input')?.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); this.sendMessage(); }
            });
        },

        close() {
            this.isOpen = false;
            document.getElementById('gd-chat-window')?.remove();
        },

        renderWindow() {
            const chatDisplay = this.stage === 'chat' ? '' : 'display:none';
            const introDisplay = this.stage === 'intro' ? '' : 'display:none';

            return `
        <div class="gd-header">
          <div class="gd-avatar">🎫</div>
          <div class="gd-header-info">
            <div class="gd-header-title">GenDesk Support</div>
            <div class="gd-header-sub">🟢 Online • Replies quickly</div>
          </div>
          <button class="gd-header-close" onclick="GDWidget.close()">✕</button>
        </div>

        <div id="gd-intro-panel" class="gd-intro" style="${introDisplay}">
          <p style="font-size:.8rem;color:#6B7280;margin-bottom:12px">Before we start, tell us a little about yourself.</p>
          <form id="gd-visitor-form">
            <div style="margin-bottom:8px">
              <label>Your Name</label>
              <input type="text" id="gd-name-input" placeholder="John Doe" required/>
            </div>
            <div>
              <label>Email (optional)</label>
              <input type="email" id="gd-email-input" placeholder="john@example.com"/>
            </div>
            <button type="submit" class="gd-start-btn">💬 Start Chat →</button>
          </form>
        </div>

        <div class="gd-body" id="gd-messages-body" style="${chatDisplay}">
          <div style="text-align:center;padding:20px 0">
            <div style="font-size:2rem">👋</div>
            <div style="font-size:.875rem;font-weight:600;color:#374151;margin:8px 0 4px">Hi there!</div>
            <div style="font-size:.8rem;color:#6B7280">How can we help you today?</div>
          </div>
        </div>

        <div class="gd-footer" id="gd-chat-footer" style="${chatDisplay}">
          <input class="gd-input" id="gd-msg-input" placeholder="Type a message…" autocomplete="off"/>
          <button class="gd-send" id="gd-send-btn" title="Send">➤</button>
        </div>
      `;
        },

        startChat() {
            const name = document.getElementById('gd-name-input')?.value.trim();
            const email = document.getElementById('gd-email-input')?.value.trim();
            if (!name) return;

            this.visitorName = name;
            this.visitorEmail = email;
            this.stage = 'chat';

            document.getElementById('gd-intro-panel').style.display = 'none';
            document.getElementById('gd-messages-body').style.display = '';
            document.getElementById('gd-chat-footer').style.display = '';

            this.addBotMessage(`Hi ${name}! 👋 Welcome to GenDesk Support. What can I help you with today?`);
            this.focusInput();
        },

        sendMessage() {
            const input = document.getElementById('gd-msg-input');
            const text = input?.value.trim();
            if (!text) return;

            this.addUserMessage(text);
            input.value = '';
            this.showTyping();

            // Simulate bot response + ticket creation
            const delay = 800 + Math.random() * 800;
            setTimeout(() => {
                this.hideTyping();

                if (this.messages.filter(m => m.role === 'user').length === 1) {
                    // First message — auto create ticket
                    this.addBotMessage(this.botReplies[Math.floor(Math.random() * this.botReplies.length)]);
                    setTimeout(() => this.createTicketFromChat(text), 1200);
                } else {
                    const reply = this.botReplies[Math.floor(Math.random() * this.botReplies.length)];
                    this.addBotMessage(reply);
                }
            }, delay);
        },

        async createTicketFromChat(message) {
            try {
                const body = {
                    subject: `Chat request from ${this.visitorName}`,
                    description: message + (this.visitorEmail ? `\n\nEmail: ${this.visitorEmail}` : ''),
                    priority: 'medium',
                    category: 'General',
                };

                // Only create if session exists  
                const sessionRes = await fetch('api/session.php', { credentials: 'include' });
                const session = await sessionRes.json();

                if (session.success) {
                    const res = await fetch('api/create-ticket.php', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        credentials: 'include',
                        body: JSON.stringify(body),
                    });
                    const data = await res.json();

                    if (data.success) {
                        this.addTicketCreated(data.data.ticket_number);
                        return;
                    }
                }
            } catch (e) { }

            // Not logged in — show sign up CTA
            this.addBotMessage('To track your request, <a href="register.html" style="color:#4F46E5;font-weight:600">create a free account</a> or <a href="login.html" style="color:#4F46E5;font-weight:600">sign in</a>.');
        },

        addBotMessage(text) {
            this.messages.push({ role: 'bot', text, time: new Date() });
            const body = document.getElementById('gd-messages-body');
            const el = document.createElement('div');
            el.className = 'gd-msg gd-bot';
            el.innerHTML = `<div class="gd-bubble">${text}</div><div class="gd-time">${this.timeLabel()}</div>`;
            body?.appendChild(el);
            body?.scrollTo({ top: body.scrollHeight, behavior: 'smooth' });
        },

        addUserMessage(text) {
            this.messages.push({ role: 'user', text, time: new Date() });
            const body = document.getElementById('gd-messages-body');
            const el = document.createElement('div');
            el.className = 'gd-msg gd-user';
            el.innerHTML = `<div class="gd-bubble">${this.escHtml(text)}</div><div class="gd-time">${this.timeLabel()}</div>`;
            body?.appendChild(el);
            body?.scrollTo({ top: body.scrollHeight, behavior: 'smooth' });
        },

        addTicketCreated(ticketNum) {
            const body = document.getElementById('gd-messages-body');
            const el = document.createElement('div');
            el.className = 'gd-msg gd-bot';
            el.innerHTML = `<div class="gd-ticket-created"><strong>🎫 Ticket ${ticketNum} Created!</strong>Your request has been logged. An agent will respond soon. You can <a href="login.html" style="color:#065F46">login to track it</a>.</div>`;
            body?.appendChild(el);
            body?.scrollTo({ top: body.scrollHeight, behavior: 'smooth' });
        },

        showTyping() {
            const body = document.getElementById('gd-messages-body');
            const el = document.createElement('div');
            el.className = 'gd-msg gd-bot';
            el.id = 'gd-typing-indicator';
            el.innerHTML = `<div class="gd-bubble gd-typing"><span></span><span></span><span></span></div>`;
            body?.appendChild(el);
            body?.scrollTo({ top: body.scrollHeight, behavior: 'smooth' });
        },

        hideTyping() {
            document.getElementById('gd-typing-indicator')?.remove();
        },

        focusInput() {
            setTimeout(() => document.getElementById('gd-msg-input')?.focus(), 100);
        },

        timeLabel() {
            return new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
        },

        escHtml(str) {
            return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        },
    };

    // Initialize widget on DOM ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => GDWidget.init());
    } else {
        GDWidget.init();
    }

    // Expose globally
    window.GDWidget = GDWidget;
})();
