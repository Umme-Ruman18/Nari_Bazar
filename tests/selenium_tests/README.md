# NariBazar — Selenium UI Testing Guide

## 📁 Test Files Created

| File | What it tests |
|------|--------------|
| `conftest.py` | Shared WebDriver setup/teardown fixture |
| `test_01_home_page.py` | Home page — title, header, hero, footer, nav |
| `test_02_login_page.py` | Login — form, admin login, OTP toggle, register link |
| `test_03_register_page.py` | Register — user/provider forms, fields, back link |
| `test_04_explore_page.py` | Explore — search bar, provider cards, category filters |
| `test_05_admin_dashboard.py` | Admin panel — stats, tabs, provider list, logout |
| `test_06_chatbot.py` | ChatBot (NariSakhi) — open, type, send, close |
| `test_07_provider_profile.py` | Provider profile — name, services, book button, reviews |
| `run_all_tests.py` | One-click runner script |

---

## ✅ Prerequisites

Before running any test:

### 1. Start Vite Dev Server (Frontend)
```powershell
cd c:\Users\Dell\Downloads\NB_Phase1
npm run dev
# Runs at http://localhost:5173
```

### 2. Start FastAPI Backend
```powershell
cd c:\Users\Dell\Downloads\NB_Phase1
.\venv\Scripts\activate
uvicorn app.main:app --reload
# Runs at http://127.0.0.1:8000
```

### 3. Chrome Browser Must Be Installed
webdriver-manager automatically downloads the matching ChromeDriver.  
No manual download needed!

---

## ▶️ Running the Tests

### Run ALL tests at once:
```powershell
python tests\selenium_tests\run_all_tests.py
```

### Run a specific test file:
```powershell
python -m pytest tests/selenium_tests/test_02_login_page.py -v
```

### Run a specific test function:
```powershell
python -m pytest tests/selenium_tests/test_02_login_page.py::TestLoginPage::test_admin_login_success -v
```

### Run with visible browser (default) or headless:
In `conftest.py` line 32, uncomment `--headless` for CI/no-browser mode.

---

## 🧪 Test Coverage Summary

### Home Page (`test_01`)
- ✔ Page title
- ✔ Header visible
- ✔ Login link present
- ✔ Hero section visible
- ✔ Footer visible
- ✔ Explore navigation
- ✔ About navigation

### Login Page (`test_02`)
- ✔ Form card loads with "Welcome Back"
- ✔ Email field editable
- ✔ Send OTP button visible
- ✔ Admin email → switches to password field
- ✔ Wrong admin password → stays on /login
- ✔ Correct admin creds → success popup → /admin-dashboard
- ✔ "Register Now" → toggles to registration card
- ✔ "Login Here" → switches back to login form

### Register Page (`test_03`)
- ✔ User registration page loads
- ✔ Email field present
- ✔ Send OTP button present
- ✔ Full name field present
- ✔ Phone field present
- ✔ Provider registration loads
- ✔ Back to login link
- ✔ URL role parameter preserved

### Explore Page (`test_04`)
- ✔ Page loads at /explore
- ✔ Search bar present and accepts text
- ✔ Provider cards render
- ✔ Category filter chips visible
- ✔ Click card → navigates to /provider-profile/:id

### Admin Dashboard (`test_05`)
- ✔ Loads with injected auth (no UI login needed)
- ✔ Admin heading visible
- ✔ Stats cards present
- ✔ Tab navigation clickable
- ✔ Provider list / table visible
- ✔ Logout clears localStorage

### ChatBot (`test_06`)
- ✔ Floating icon visible on home
- ✔ Click opens chat window
- ✔ Input field present
- ✔ Typed message appears after Send
- ✔ Close button hides window

### Provider Profile (`test_07`)
- ✔ Profile page loads (uses live backend to get provider id)
- ✔ Provider name heading visible
- ✔ Services section present
- ✔ Enquiry / Book button present
- ✔ Reviews section present

---

## 🔧 Common Fixes

| Problem | Fix |
|---------|-----|
| `SessionNotCreatedException` | Update Chrome or let webdriver-manager update automatically |
| Tests fail with "element not found" | Increase `IMPLICIT_WAIT` in `conftest.py` |
| Frontend not loading | Make sure `npm run dev` is running on port 5173 |
| Backend tests skip | Make sure `uvicorn` is running on port 8000 |
| Wrong URL in conftest | Change `BASE_URL` in `conftest.py` to your actual frontend URL |

---

## 📌 Next Steps After Selenium

Once Selenium tests pass:
1. **API Testing** → Postman collection for all FastAPI endpoints
2. **DB Testing** → SQLAlchemy model validation + PostgreSQL queries  
3. **RAG Testing** → `test_rag_chat.py`, `test_rag_insert.py`, `test_rag_search.py`
