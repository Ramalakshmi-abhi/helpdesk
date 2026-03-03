# GenDesk Enterprise Support System

A **Zendesk-level** enterprise customer support platform built with HTML, CSS, JavaScript, PHP, and MySQL.

---

## 🚀 Features

| Feature | Details |
|---|---|
| **Multi-Role Dashboards** | Admin, Agent, Customer with separate UIs |
| **Ticket Management** | Create, assign, reply, change status/priority |
| **Live Chat Widget** | Embeddable floating chat that auto-creates tickets |
| **Analytics Dashboard** | Charts, agent performance, resolution time |
| **Knowledge Base** | Searchable articles with categories |
| **Notification System** | Real-time alerts per role |
| **File Attachments** | Secure upload (JPG, PNG, PDF, DOC) |
| **Internal Notes** | Agent-only private notes on tickets |
| **Auto Assignment** | Round-robin least-loaded agent assignment |
| **Activity Log** | Full audit trail of every ticket change |

---

## 📁 Project Structure

```
desk/
├── index.html          # Landing page
├── login.html          # Sign in
├── register.html       # Sign up
├── admin.html          # Admin dashboard
├── agent.html          # Agent workspace
├── customer.html       # Customer portal
├── ticket.html         # Ticket conversation
├── help.html           # Public knowledge base
│
├── css/
│   └── style.css       # Complete design system
│
├── js/
│   ├── app.js          # Core application JS
│   └── widget.js       # Embeddable chat widget
│
├── api/
│   ├── config.php          # DB config + helpers
│   ├── login.php           # POST: authenticate user
│   ├── logout.php          # GET: destroy session
│   ├── register.php        # POST: create customer account
│   ├── session.php         # GET: check auth status
│   ├── create-ticket.php   # POST: create ticket
│   ├── get-tickets.php     # GET: list tickets (role-filtered)
│   ├── get-ticket.php      # GET: single ticket + messages
│   ├── send-message.php    # POST: reply or internal note
│   ├── assign-ticket.php   # POST: assign agent
│   ├── change-status.php   # POST: status/priority change
│   ├── upload-file.php     # POST: file attachment
│   ├── get-users.php       # GET: list users
│   ├── create-user.php     # POST/PUT/DELETE: user CRUD
│   ├── get-notifications.php  # GET: user notifications
│   ├── analytics.php       # GET: admin analytics
│   └── knowledge-base.php  # GET/POST/PUT/DELETE: KB articles
│
├── uploads/            # Uploaded files (secured)
│   └── .htaccess       # PHP execution blocked
│
└── database.sql        # Full schema + seed data
```

---

## 🖥 Local Setup (XAMPP)

### Step 1: Place Files
```
Copy all files to: C:\xampp\htdocs\desk\
```

### Step 2: Start XAMPP
- Start **Apache** and **MySQL** in XAMPP Control Panel

### Step 3: Import Database
```bash
# Via MySQL CLI:
C:\xampp\mysql\bin\mysql.exe -u root -e "source C:/xampp/htdocs/desk/database.sql"

# OR via phpMyAdmin:
# 1. Go to http://localhost/phpmyadmin
# 2. Click "Import" tab
# 3. Select database.sql and click Go
```

### Step 4: Open App
```
http://localhost/desk/
```

---

## 🔑 Demo Login Credentials

| Role | Email | Password |
|---|---|---|
| **Admin** | admin@helpdesk.com | Admin@1234 |
| **Agent** | agent@helpdesk.com | Admin@1234 |
| **Customer** | customer@helpdesk.com | Admin@1234 |

---

## 🔧 Configuration

Edit `api/config.php` to change database settings:

```php
define('DB_HOST', 'localhost');
define('DB_NAME', 'helpdesk_system');
define('DB_USER', 'root');
define('DB_PASS', '');
define('APP_URL', 'http://localhost/desk');
```

---

## 🌐 Production Deployment

### Option A: All-in-One PHP Host (Hostinger / cPanel)

1. Upload all files to `public_html/`
2. Create MySQL database via cPanel
3. Import `database.sql`
4. Update `api/config.php` with production DB credentials
5. Update `APP_URL` in `config.php`

### Option B: Split Deployment (Vercel + Railway)

**Frontend (Vercel)**:
```bash
# Install Vercel CLI
npm i -g vercel

# Deploy HTML/CSS/JS files
vercel --prod
```

**Backend + DB (Railway)**:
1. Create Railway project → Add MySQL plugin
2. Add PHP service (use Railway's PHP template)
3. Set environment variables for DB credentials
4. Upload API files
5. Update `APP_URL` in config.php to point to Vercel domain

### Option C: Shared PHP Host + PlanetScale/Aiven MySQL

```php
// api/config.php — update for cloud MySQL
define('DB_HOST', 'your-db-host.planetscale.com');
define('DB_NAME', 'helpdesk');
define('DB_USER', 'your-username');
define('DB_PASS', 'your-password');
```

---

## 🔒 Security Features

- ✅ PDO Prepared Statements (SQL injection protection)
- ✅ `htmlspecialchars()` XSS protection everywhere
- ✅ `password_hash()` / `password_verify()` (bcrypt cost 12)
- ✅ Role-based access control on every endpoint
- ✅ File upload type + size validation
- ✅ PHP execution blocked in `/uploads/`
- ✅ Session hardening (httponly, strict mode)

---

## 💬 Embedding the Chat Widget

Add to any HTML page:

```html
<script src="https://yourdomain.com/desk/js/widget.js"></script>
```

The widget automatically:
- Shows a floating chat button
- Collects visitor name/email
- Simulates agent responses
- Creates a ticket if the visitor is logged in

---

## 📊 API Reference

| Endpoint | Method | Auth | Description |
|---|---|---|---|
| `/api/login.php` | POST | Public | Authenticate user |
| `/api/register.php` | POST | Public | Create customer account |
| `/api/session.php` | GET | Public | Check auth status |
| `/api/logout.php` | GET | Any | Destroy session |
| `/api/create-ticket.php` | POST | Any | Create ticket |
| `/api/get-tickets.php` | GET | Any | List tickets |
| `/api/get-ticket.php` | GET | Any | Get ticket + messages |
| `/api/send-message.php` | POST | Any | Reply or internal note |
| `/api/upload-file.php` | POST | Any | Upload attachment |
| `/api/assign-ticket.php` | POST | Admin/Agent | Assign agent |
| `/api/change-status.php` | POST | Any | Change status/priority |
| `/api/get-users.php` | GET | Admin/Agent | List users |
| `/api/create-user.php` | POST/PUT/DELETE | Admin | User CRUD |
| `/api/get-notifications.php` | GET | Any | User notifications |
| `/api/analytics.php` | GET | Admin | Dashboard analytics |
| `/api/knowledge-base.php` | GET/POST/PUT/DELETE | Mixed | KB articles |

---

## 🏗 Tech Stack

- **Frontend**: HTML5, CSS3 (design system), Vanilla JavaScript (ES2020+)
- **Backend**: PHP 8.0+ (REST API, PDO)
- **Database**: MySQL 8.0 (InnoDB, normalized)
- **Auth**: PHP Sessions (httponly, strict mode)

---

*Built as a production-ready enterprise support platform.*
