import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { useNavigate, useLocation } from "react-router-dom";
import api from "../services/api";
import { showToast } from "../Components/Toast/toastBus";
import {
  Mail,
  CheckCircle2,
  Lock,
  Eye,
  EyeOff,
  KeyRound,
  AlertCircle,
  Info,
  Users,
  Briefcase,
  ArrowLeft,
} from "lucide-react";
import "./Login.css";

const POPUP_ICONS = {
  mail: Mail,
  success: CheckCircle2,
  warning: AlertCircle,
  info: Info,
};

const REMEMBER_EMAIL_KEY = "naribazar_remembered_email";

// TEMPORARY legacy frontend-only admin login.
// Replace the value below with the exact admin password you previously used.
// Frontend-only credentials are visible to anyone inspecting the deployed app.
const ADMIN_EMAIL = "info@naribazar.in";
const ADMIN_PASSWORD = "REPLACE_WITH_YOUR_EXISTING_ADMIN_PASSWORD";

const getRememberedEmail = () => {
  try {
    return localStorage.getItem(REMEMBER_EMAIL_KEY) || "";
  } catch (error) {
    return "";
  }
};

const PASSWORD_RULE_MESSAGE =
  "Password must have 8+ characters, uppercase, lowercase, number and special character";

// Shown as bullet points in the "Password Requirements" popup.
const PASSWORD_INFO_MESSAGE = [
  "At least 8 characters",
  "One uppercase letter (A-Z)",
  "One lowercase letter (a-z)",
  "One number (0-9)",
  "One special character (@ # $ ! %)",
];

const isPasswordValid = (pw = "") =>
  pw.length >= 8 &&
  /[A-Z]/.test(pw) &&
  /[a-z]/.test(pw) &&
  /\d/.test(pw) &&
  /[^A-Za-z0-9]/.test(pw);

const getPasswordMissingMessage = (pw = "") => {
  const missing = [];
  if (pw.length < 8) missing.push("8 characters");
  if (!/[A-Z]/.test(pw)) missing.push("one uppercase letter");
  if (!/[a-z]/.test(pw)) missing.push("one lowercase letter");
  if (!/\d/.test(pw)) missing.push("one number");
  if (!/[^A-Za-z0-9]/.test(pw)) missing.push("one special character");
  if (missing.length === 0) return "";
  const list =
    missing.length === 1
      ? missing[0]
      : `${missing.slice(0, -1).join(", ")} and ${missing[missing.length - 1]}`;
  return `At least ${list} needed.`;
};

function SvgConfirmPopup({
  icon = "success",
  title,
  message,
  buttonLabel = "OK",
  onClose,
}) {
  const IconComponent = POPUP_ICONS[icon] || POPUP_ICONS.success;

  return (
    <div className="popup-overlay icon-popup-overlay">
      <div className="confirm-popup icon-confirm-popup">
        <div className="icon-popup-icon-wrap">
          <IconComponent className="popup-icon" strokeWidth={1.8} />
        </div>
        {title && <h3>{title}</h3>}
        {Array.isArray(message) ? (
          <ul className="popup-bullets">
            {message.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        ) : (
          message && <p>{message}</p>
        )}
        <div className="popup-buttons icon-popup-buttons">
          <button
            type="button"
            className="popup-confirm"
            onClick={onClose}
            autoFocus
          >
            {buttonLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

function Login() {
  const location = useLocation();
  const navigate = useNavigate();
  const [showRegisterCard, setShowRegisterCard] = useState(
    location.state?.openRegister === true
  );

  const [email, setEmail] = useState(getRememberedEmail);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(() => getRememberedEmail() !== "");
  const [loading, setLoading] = useState(false);
  const [loginOtpSent, setLoginOtpSent] = useState(false);
  const [loginOtp, setLoginOtp] = useState("");
  const [svgPopup, setSvgPopup] = useState(null);

  const closeSvgPopup = () => {
    const followUp = svgPopup?.onOk;
    setSvgPopup(null);
    if (followUp) followUp();
  };

  // ---------------- FORGOT PASSWORD ----------------
  const [showForgot, setShowForgot] = useState(false);
  const [fpEmail, setFpEmail] = useState("");
  const [fpPassword, setFpPassword] = useState("");
  const [fpConfirm, setFpConfirm] = useState("");
  const [showFpPassword, setShowFpPassword] = useState(false);
  const [showFpConfirm, setShowFpConfirm] = useState(false);
  const [fpOtp, setFpOtp] = useState("");
  const [fpOtpSent, setFpOtpSent] = useState(false);
  const [fpOtpVerified, setFpOtpVerified] = useState(false);
  const [fpTried, setFpTried] = useState(false);
  const [fpTimer, setFpTimer] = useState(0);
  const [fpInfoShown, setFpInfoShown] = useState(false);

  useEffect(() => {
    if (fpTimer <= 0) return undefined;
    const interval = setInterval(() => setFpTimer((prev) => prev - 1), 1000);
    return () => clearInterval(interval);
  }, [fpTimer]);

  const resetForgotState = () => {
    setFpEmail("");
    setFpPassword("");
    setFpConfirm("");
    setShowFpPassword(false);
    setShowFpConfirm(false);
    setFpOtp("");
    setFpOtpSent(false);
    setFpOtpVerified(false);
    setFpTried(false);
    setFpTimer(0);
    setFpInfoShown(false);
  };

  const openForgot = () => {
    resetForgotState();
    setFpEmail(email.trim().toLowerCase());
    setShowForgot(true);
  };

  const closeForgot = () => {
    resetForgotState();
    setShowForgot(false);
  };

  const fpErrors = () => {
    const errs = {};
    const cleanEmail = fpEmail.trim().toLowerCase();
    if (!cleanEmail) errs.email = "Email address is mandatory";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      errs.email = "Enter a valid email address";
    }
    if (fpOtpVerified) {
      if (!isPasswordValid(fpPassword)) errs.password = PASSWORD_RULE_MESSAGE;
      if (!fpConfirm) errs.confirm = "Please confirm your password";
      else if (fpConfirm !== fpPassword) errs.confirm = "Passwords do not match";
    }
    return errs;
  };

  const handleFpPasswordFocus = (event) => {
    if (fpInfoShown) return;
    const input = event.target;
    setFpInfoShown(true);
    setSvgPopup({
      icon: "info",
      title: "Password Requirements",
      message: PASSWORD_INFO_MESSAGE,
      onOk: () => input.focus(),
    });
  };

  const sendForgotOtp = async (isResend = false) => {
    if (loading) return;
    const cleanEmail = fpEmail.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setFpTried(true);
      showToast("Please enter a valid registered email address.", "warning", 3200, "warning");
      return;
    }
    try {
      setLoading(true);
      const response = await api.post("/auth/send-otp?purpose=login", {
        email: cleanEmail,
      });
      const data = response.data || {};

      if (data.success) {
        setFpEmail(cleanEmail);
        setFpOtp("");
        setFpOtpSent(true);
        setFpTimer(60);
        setSvgPopup({
          icon: "mail",
          title: "OTP Sent",
          message: isResend
            ? "A new 6-digit verification code was sent to your email."
            : "We've sent a 6-digit verification code to your email. Please check your inbox.",
        });
      } else if (data.registered === false) {
        setFpOtpSent(false);
        setSvgPopup({
          icon: "warning",
          title: "Not Registered",
          message: "This email is not registered. Please register to continue.",
          buttonLabel: "Register",
          onOk: () => {
            resetForgotState();
            setShowForgot(false);
            setShowRegisterCard(true);
          },
        });
      } else {
        showToast(data.message || "Unable to send OTP.", "error", 3200, "error");
      }
    } catch (error) {
      console.error("Forgot password send OTP error:", error);
      const detail = error.response?.data?.detail;
      showToast(
        (typeof detail === "string" ? detail : null) ||
        error.response?.data?.message ||
        "Unable to connect to the server.",
        "error",
        3200,
        "error"
      );
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyForgotOtp = async () => {
    if (loading) return;
    const cleanEmail = fpEmail.trim().toLowerCase();
    const cleanOtp = fpOtp.replace(/\D/g, "").slice(0, 6);
    if (cleanOtp.length !== 6) {
      showToast("Please enter a valid 6-digit OTP.", "warning", 3200, "warning");
      return;
    }
    try {
      setLoading(true);
      const response = await api.post("/auth/verify-reset-otp", {
        email: cleanEmail,
        otp: cleanOtp,
      });
      const data = response.data || {};
      if (data.success) {
        setFpOtpVerified(true);
        setFpTried(false);
        setSvgPopup({
          icon: "success",
          title: "OTP Verified",
          message: "Your email is verified. Now create your new password.",
        });
      } else {
        showToast(data.message || "Unable to verify OTP.", "error", 3200, "invalid");
      }
    } catch (error) {
      console.error("Forgot password OTP verification error:", error);
      const detail = error.response?.data?.detail;
      showToast(
        (typeof detail === "string" ? detail : null) ||
        error.response?.data?.message ||
        "Unable to verify OTP.",
        "error",
        3200,
        "invalid"
      );
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async () => {
    if (loading) return;
    if (!fpOtpVerified) {
      showToast("Please verify the OTP first.", "warning", 3200, "warning");
      return;
    }
    const errors = fpErrors();
    if (errors.password || errors.confirm) {
      setFpTried(true);
      showToast(errors.password || errors.confirm, "warning", 3200, "warning");
      return;
    }
    const cleanOtp = fpOtp.replace(/\D/g, "").slice(0, 6);

    try {
      setLoading(true);
      const response = await api.post("/auth/reset-password", {
        email: fpEmail,
        otp: cleanOtp,
        new_password: fpPassword,
      });
      const data = response.data || {};
      if (data.success === false) {
        showToast(data.message || "Unable to set password.", "error", 3200, "invalid");
        return;
      }

      const doneEmail = fpEmail;
      setSvgPopup({
        icon: "success",
        title: "Password Set Successfully",
        message: "Your password has been set. Please login with your new password.",
        onOk: () => {
          resetForgotState();
          setShowForgot(false);
          setEmail(doneEmail);
          setPassword("");
        },
      });
    } catch (error) {
      console.error("Reset password error:", error);
      const detail = error.response?.data?.detail;
      showToast(
        (typeof detail === "string" ? detail : null) ||
        error.response?.data?.message ||
        "Unable to set password.",
        "error",
        3200,
        "error"
      );
    } finally {
      setLoading(false);
    }
  };

  const isValidEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

  const saveRememberedEmail = (cleanEmail) => {
    try {
      if (rememberMe) localStorage.setItem(REMEMBER_EMAIL_KEY, cleanEmail);
      else localStorage.removeItem(REMEMBER_EMAIL_KEY);
    } catch (error) {
      console.error("Remember Me save error:", error);
    }
  };

  // Save authenticated account details and redirect after OTP verification.
  const completeLogin = async (data, cleanEmail) => {
    const role = String(data.role || "").toLowerCase();
    if (!['user', 'provider', 'admin'].includes(role)) {
      showToast(
        "Login verification succeeded, but the account role was not returned. Please contact support.",
        "error",
        4000,
        "invalid-role"
      );
      return;
    }

    const account = data.user || data.provider || {};
    const userId = data.user_id ?? data.account_id ?? account.id ?? data.id ?? null;
    const providerId = data.provider_id ?? data.account_id ?? account.id ?? data.id ?? null;

    const loggedInAccount = {
      ...account,
      id: role === "provider" ? providerId : userId,
      user_id: role === "user" ? userId : undefined,
      provider_id: role === "provider" ? providerId : undefined,
      full_name: data.full_name ?? account.full_name ?? "",
      email: data.email ?? account.email ?? cleanEmail,
      phone: data.phone ?? account.phone ?? "",
      city: data.city ?? account.city ?? "",
      role,
    };

    [
      "isLoggedIn", "role", "email", "full_name", "user", "provider_id",
      "user_id", "access_token",
    ].forEach((key) => localStorage.removeItem(key));

    localStorage.setItem("isLoggedIn", "true");
    localStorage.setItem("role", role);
    localStorage.setItem("email", loggedInAccount.email || cleanEmail);
    localStorage.setItem("full_name", loggedInAccount.full_name || "");
    localStorage.setItem("user", JSON.stringify(loggedInAccount));

    if (data.access_token) localStorage.setItem("access_token", data.access_token);
    if (role === "provider" && providerId) localStorage.setItem("provider_id", String(providerId));
    if (role === "user" && userId) localStorage.setItem("user_id", String(userId));

    saveRememberedEmail(cleanEmail);
    window.dispatchEvent(new Event("authChange"));
    setLoginOtpSent(false);
    setLoginOtp("");

    setSvgPopup({
      icon: "success",
      title: "Login Successful",
      message: "You're all set. Redirecting you to your dashboard.",
      onOk: () =>
        navigate(
          role === "admin"
            ? "/admin-dashboard"
            : role === "provider"
              ? "/provider-dashboard"
              : "/user-dashboard"
        ),
    });
  };

  const handleLogin = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!isValidEmail(cleanEmail)) {
      showToast("Please enter a valid email address.", "warning", 3200, "warning");
      return;
    }
    if (!password) {
      showToast("Please enter your password.", "warning", 3200, "warning");
      return;
    }

    try {
      setLoading(true);

      // Restore the legacy frontend-only admin login. Set ADMIN_PASSWORD above
      // to the exact password used previously before testing this branch.
      if (cleanEmail === ADMIN_EMAIL && ADMIN_PASSWORD !== "REPLACE_WITH_YOUR_EXISTING_ADMIN_PASSWORD" && password === ADMIN_PASSWORD) {
        await completeLogin(
          { success: true, role: "admin", email: cleanEmail, full_name: "Admin" },
          cleanEmail
        );
        return;
      }

      const response = await api.post("/auth/login", {
        email: cleanEmail,
        password,
      });
      const data = response.data || {};

      if (!data.success) {
        if (data.registered === false) {
          showToast(
            data.message || "No details found. Please register before login.",
            "warning",
            3200,
            "notfound"
          );
          return;
        }
        showToast(data.message || "Invalid email or password.", "error", 3200, "invalid");
        return;
      }

      // This backend sends an OTP first; role is returned after verification.
      if (data.requires_otp_verification === true) {
        setEmail(cleanEmail);
        setLoginOtp("");
        setLoginOtpSent(true);
        showToast(
          data.message || "OTP sent to your email. Please verify to continue.",
          "success",
          3200,
          "otp-sent"
        );
        return;
      }

      // Compatibility with an API that returns the role directly.
      await completeLogin(data, cleanEmail);
    } catch (error) {
      console.error("Login error:", error);
      const status = error.response?.status;
      const detail = error.response?.data?.detail;
      const message = typeof detail === "string" ? detail : "";

      // Distinguish a missing account from a missing API route. Both can
      // return HTTP 404, but they require different fixes.
      if (status === 404 && /no account found/i.test(message)) {
        showToast(
          "No account was found for this email in the connected database. Check the email and database/project, or contact support.",
          "warning",
          4200,
          "notfound"
        );
      } else if (status === 404) {
        showToast(
          "Login API route not found (404). Check that the backend is running on port 8000 and that /api/v1/auth/login is registered.",
          "error",
          4500,
          "route-not-found"
        );
      } else if (status === 401) {
        showToast("Invalid email or password.", "error", 3200, "invalid");
      } else {
        showToast(
          message || error.response?.data?.message ||
          (status ? `Login failed (HTTP ${status}).` : "Unable to connect to the server."),
          "error",
          4000,
          "error"
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyLoginOtp = async () => {
    const cleanEmail = email.trim().toLowerCase();
    const cleanOtp = loginOtp.replace(/\D/g, "").slice(0, 6);
    if (cleanOtp.length !== 6) {
      showToast("Please enter a valid 6-digit OTP.", "warning", 3200, "warning");
      return;
    }

    try {
      setLoading(true);
      const response = await api.post("/auth/verify-otp", {
        email: cleanEmail,
        otp: cleanOtp,
      });
      const data = response.data || {};
      if (!data.success) {
        showToast(data.message || "OTP verification failed. Please try again.", "error", 3200, "invalid-otp");
        return;
      }
      await completeLogin(data, cleanEmail);
    } catch (error) {
      console.error("Login OTP verification error:", error);
      const detail = error.response?.data?.detail;
      showToast(
        (typeof detail === "string" ? detail : null) ||
        error.response?.data?.message ||
        "Unable to verify OTP.",
        "error",
        3200,
        "error"
      );
    } finally {
      setLoading(false);
    }
  };

  const handleEnterKey = (event) => {
    if (event.key === "Enter" && !loading) {
      if (loginOtpSent) handleVerifyLoginOtp();
      else handleLogin();
    }
  };

  return (
    <div className="login-page">
      <div className="login-form-card">
        <div className="login-avatar">
          <img src="/image/logo2.jpeg" alt="NariBazar" />
        </div>

        {showForgot ? (
          <>
            <div className="login-header">
              <div className="login-title-row">
                <button type="button" className="login-home-arrow" onClick={closeForgot} aria-label="Back to Login" title="Back to Login">
                  <ArrowLeft size={18} strokeWidth={2.2} />
                </button>
                <h2>Forgot Password</h2>
              </div>
              <p>Enter your registered email. We will send an OTP before you create a new password.</p>
            </div>

            <div className="field-label">Email Address</div>
            <div className="input-box email-entry-box">
              <span className="login-field-icon" aria-hidden="true"><Mail strokeWidth={1.8} /></span>
              <input
                type="email"
                placeholder="Enter Registered Email"
                autoComplete="email"
                readOnly={fpOtpSent}
                value={fpEmail}
                className={fpTried && fpErrors().email ? "input-error" : ""}
                onChange={(event) => setFpEmail(event.target.value.replace(/\s/g, ""))}
              />
            </div>
            {fpTried && fpErrors().email && <p className="field-error">{fpErrors().email}</p>}

            {!fpOtpSent ? (
              <button className="main-btn fp-main-btn" onClick={() => sendForgotOtp(false)} disabled={loading}>
                {loading ? "Sending OTP..." : "Send OTP"}
              </button>
            ) : !fpOtpVerified ? (
              <>
                <div className="field-label fp-confirm-label">Enter OTP</div>
                <div className="input-box otp-entry-box">
                  <span className="login-field-icon" aria-hidden="true"><KeyRound strokeWidth={1.8} /></span>
                  <input
                    className="login-otp-input"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="Enter 6-digit OTP"
                    value={fpOtp}
                    autoFocus
                    onChange={(event) => setFpOtp(event.target.value.replace(/\D/g, "").slice(0, 6))}
                    onKeyDown={(event) => { if (event.key === "Enter") handleVerifyForgotOtp(); }}
                  />
                </div>
                <button className="main-btn fp-main-btn" onClick={handleVerifyForgotOtp} disabled={loading || fpOtp.length !== 6}>
                  {loading ? "Verifying..." : "Verify OTP"}
                </button>
                <p className="fp-resend">
                  Didn't get the code?{" "}
                  <span className={fpTimer > 0 ? "is-disabled" : ""} onClick={() => { if (fpTimer === 0) sendForgotOtp(true); }}>
                    {fpTimer > 0 ? `Resend (${fpTimer}s)` : "Resend"}
                  </span>
                </p>
              </>
            ) : (
              <>
                <div className="field-label">New Password</div>
                <div className="input-box password-entry-box">
                  <span className="login-field-icon" aria-hidden="true"><Lock strokeWidth={1.8} /></span>
                  <input
                    className={`login-password-input${fpTried && fpErrors().password ? " input-error" : ""}`}
                    type={showFpPassword ? "text" : "password"}
                    placeholder="Enter New Password"
                    autoComplete="new-password"
                    maxLength={64}
                    onFocus={handleFpPasswordFocus}
                    value={fpPassword}
                    onChange={(event) => setFpPassword(event.target.value.replace(/\s/g, ""))}
                  />
                  <button type="button" className="login-password-toggle" aria-label={showFpPassword ? "Hide password" : "Show password"} onClick={() => setShowFpPassword((value) => !value)}>
                    {showFpPassword ? <EyeOff size={19} strokeWidth={1.8} /> : <Eye size={19} strokeWidth={1.8} />}
                  </button>
                </div>
                {fpTried && fpErrors().password && <p className="field-error">{fpErrors().password}</p>}

                <div className="field-label fp-confirm-label">Confirm New Password</div>
                <div className="input-box password-entry-box">
                  <span className="login-field-icon" aria-hidden="true"><Lock strokeWidth={1.8} /></span>
                  <input
                    className={`login-password-input${fpTried && fpErrors().confirm ? " input-error" : ""}`}
                    type={showFpConfirm ? "text" : "password"}
                    placeholder="Confirm New Password"
                    autoComplete="new-password"
                    maxLength={64}
                    value={fpConfirm}
                    onChange={(event) => setFpConfirm(event.target.value.replace(/\s/g, ""))}
                  />
                  <button type="button" className="login-password-toggle" aria-label={showFpConfirm ? "Hide password" : "Show password"} onClick={() => setShowFpConfirm((value) => !value)}>
                    {showFpConfirm ? <EyeOff size={19} strokeWidth={1.8} /> : <Eye size={19} strokeWidth={1.8} />}
                  </button>
                </div>
                {fpTried && fpErrors().confirm && <p className="field-error">{fpErrors().confirm}</p>}
                <button className="main-btn fp-main-btn" onClick={handleResetPassword} disabled={loading}>
                  {loading ? "Saving Password..." : "Reset Password"}
                </button>
              </>
            )}
            <div className="divider"><span>OR</span></div>
            <p className="switch-link">Remembered your password? <span onClick={closeForgot}>Login Here</span></p>
          </>
        ) : !showRegisterCard ? (
          <>
            <div className="login-header">
              <div className="login-title-row">
                <button type="button" className="login-home-arrow" onClick={() => navigate("/")} aria-label="Go to Home" title="Go to Home">
                  <ArrowLeft size={18} strokeWidth={2.2} />
                </button>
                <h2>{loginOtpSent ? "Verify Your Email" : "Welcome Back"}</h2>
              </div>
              <p>
                {loginOtpSent
                  ? `Enter the 6-digit OTP sent to ${email}.`
                  : "Access your NariBazar account and continue exploring services and opportunities."}
              </p>
            </div>

            <div className="field-label">Email Address</div>
            <div className="input-box email-entry-box">
              <span className="login-field-icon" aria-hidden="true"><Mail strokeWidth={1.8} /></span>
              <input
                type="email"
                placeholder="Enter Email Address"
                autoComplete="email"
                value={email}
                readOnly={loginOtpSent}
                onChange={(event) => setEmail(event.target.value.replace(/\s/g, ""))}
                onKeyDown={handleEnterKey}
              />
            </div>

            {!loginOtpSent ? (
              <>
                <div className="field-label">Password</div>
                <div className="input-box password-entry-box">
                  <span className="login-field-icon" aria-hidden="true"><Lock strokeWidth={1.8} /></span>
                  <input
                    className="login-password-input"
                    type={showPassword ? "text" : "password"}
                    placeholder="Enter Password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    onKeyDown={handleEnterKey}
                  />
                  <button type="button" className="login-password-toggle" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword((value) => !value)}>
                    {showPassword ? <EyeOff size={19} strokeWidth={1.8} /> : <Eye size={19} strokeWidth={1.8} />}
                  </button>
                </div>

                <div className="login-options login-options-row">
                  <label>
                    <input type="checkbox" checked={rememberMe} onChange={(event) => setRememberMe(event.target.checked)} />
                    Remember Me
                  </label>
                  <button type="button" className="forgot-password-link" onClick={openForgot}>Forgot Password?</button>
                </div>

                <button className="main-btn" onClick={handleLogin} disabled={loading}>
                  {loading ? "Logging in..." : "Login"}
                </button>
              </>
            ) : (
              <>
                <div className="field-label">Enter OTP</div>
                <div className="input-box otp-entry-box">
                  <span className="login-field-icon" aria-hidden="true"><KeyRound strokeWidth={1.8} /></span>
                  <input
                    className="login-otp-input"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    placeholder="Enter 6-digit OTP"
                    value={loginOtp}
                    autoFocus
                    onChange={(event) => setLoginOtp(event.target.value.replace(/\D/g, "").slice(0, 6))}
                    onKeyDown={handleEnterKey}
                  />
                </div>
                <button className="main-btn" onClick={handleVerifyLoginOtp} disabled={loading || loginOtp.length !== 6}>
                  {loading ? "Verifying..." : "Verify OTP"}
                </button>
                <p className="switch-link">
                  <span onClick={() => { setLoginOtpSent(false); setLoginOtp(""); }}>Back to Login</span>
                </p>
              </>
            )}

            <div className="divider"><span>OR</span></div>
            <p className="switch-link">New to NariBazar? <span onClick={() => setShowRegisterCard(true)}>Register Now</span></p>
          </>
        ) : (
          <>
            <div className="login-header">
              <h2>Create Account</h2>
              <p className="register-subtitle">Select how you want to join NariBazar</p>
            </div>
            <div className="register-options">
              <div className="register-option-card" onClick={() => navigate("/register?role=user")}>
                <Users className="register-option-icon" strokeWidth={2} />
                <h4>User Registration</h4>
              </div>
              <div className="register-option-card" onClick={() => navigate("/register?role=provider")}>
                <Briefcase className="register-option-icon" strokeWidth={2} />
                <h4>Service Provider</h4>
              </div>
            </div>
            <p className="switch-link">Already have an account? <span onClick={() => setShowRegisterCard(false)}>Login Here</span></p>
          </>
        )}
      </div>

      {svgPopup && createPortal(
        <SvgConfirmPopup
          icon={svgPopup.icon}
          title={svgPopup.title}
          message={svgPopup.message}
          buttonLabel={svgPopup.buttonLabel}
          onClose={closeSvgPopup}
        />,
        document.body
      )}
    </div>
  );
}

export default Login;