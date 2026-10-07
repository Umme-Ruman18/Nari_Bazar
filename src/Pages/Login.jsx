import { useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate, useLocation } from "react-router-dom";
import api from "../services/api";
import { showToast } from "../Components/Toast/toastBus";
import {
  Mail,
  CheckCircle2,
  Lock,
  KeyRound,
  Users,
  Briefcase,
  ArrowLeft,
} from "lucide-react";
import "./Login.css";

// ---------------------------------------------------------------------
// Confirm popup — same pattern as Register.jsx. Used for "OTP Sent"
// and "Login Successful" instead of a toast, since these moments should
// stay on screen until the user acknowledges them (and, for login
// success, only navigate once they've clicked OK).
// Icons now come from lucide-react instead of hand-drawn inline SVGs.
// ---------------------------------------------------------------------

const POPUP_ICONS = {
  mail: Mail,
  success: CheckCircle2,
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

    {message && <p>{message}</p>}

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
const [showRegisterCard, setShowRegisterCard] = useState(
location.state?.openRegister === true
);
const [email, setEmail] = useState("");
const [otp, setOtp] = useState("");
const [password, setPassword] = useState("");
const [loading, setLoading] = useState(false);
const [otpSent, setOtpSent] = useState(false);

// SVG confirmation popup for OTP Sent / Login Successful. Unlike a
// toast, this stays on screen until the user taps "OK" — and can carry
// a follow-up action (e.g. navigating to the dashboard) that only runs
// once the user has acknowledged the message.
const [svgPopup, setSvgPopup] = useState(null);

const closeSvgPopup = () => {
const followUp = svgPopup?.onOk;
setSvgPopup(null);
if (followUp) followUp();
};

const navigate = useNavigate();

// Static admin credentials for your team/demo login.
const ADMIN_EMAIL = "info@naribazar.in";
const ADMIN_PASSWORD = "594867";

const isAdminEmail =
email.trim().toLowerCase() === ADMIN_EMAIL;

const isValidEmail = (value) =>
/^[^\s@]+@[^\s@]+.[^\s@]+$/.test(value);

const handleAdminLogin = () => {
const cleanEmail = email.trim().toLowerCase();

if (cleanEmail !== ADMIN_EMAIL) {
  showToast("Invalid admin email.", "error", 3200, "invalid");
  return;
}

if (password !== ADMIN_PASSWORD) {
  showToast("Invalid admin password.", "error", 3200, "invalid");
  return;
}

localStorage.clear();

localStorage.setItem("isLoggedIn", "true");
localStorage.setItem("role", "admin");
localStorage.setItem("email", ADMIN_EMAIL);
localStorage.setItem("full_name", "NariBazar Admin");

localStorage.setItem(
  "user",
  JSON.stringify({
    id: "admin",
    full_name: "NariBazar Admin",
    email: ADMIN_EMAIL,
    role: "admin",
  })
);

window.dispatchEvent(new Event("authChange"));

setSvgPopup({
  icon: "success",
  title: "Login Successful",
  message: "Welcome back, Admin! Redirecting you to your dashboard.",
  onOk: () => navigate("/admin-dashboard"),
});

};

const handleSendOtp = async () => {
const cleanEmail = email.trim().toLowerCase();

if (!isValidEmail(cleanEmail)) {
  showToast(
    "Please enter a valid email address.",
    "warning",
    3200,
    "warning"
  );
  return;
}

try {
  setLoading(true);

  // purpose=login tells the backend to check the email against the
  // Provider + User tables (login rules) instead of the normal
  // registration rules. Registration keeps calling /auth/send-otp with
  // no purpose param, so that flow is untouched.
  const response = await api.post(
    "/auth/send-otp?purpose=login",
    { email: cleanEmail }
  );

  const data = response.data || {};

  if (data.success) {
    // Registered account (found in Provider or User table) — OTP was
    // generated and sent. Show the OTP popup and reveal the OTP field.
    setEmail(cleanEmail);
    setOtpSent(true);

    setSvgPopup({
      icon: "mail",
      title: "OTP Sent",
      message:
        "We've sent a 6-digit verification code to your email. Please check your inbox.",
    });
  } else if (data.registered === false) {
    // Email not found in either table — do NOT send an OTP or open
    // the OTP popup. Just point the user to registration.
    setOtpSent(false);
    showToast(
      data.message ||
        "No details found. Please register before login.",
      "warning",
      3200,
      "notfound"
    );
  } else {
    // Any other failure (server error, rate limit, etc.)
    showToast(
      data.message || "Unable to send OTP.",
      "error",
      3200,
      "error"
    );
  }
} catch (error) {
  console.error("Send OTP error:", error);
  showToast(
    error.response?.data?.detail ||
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

const handleLogin = async () => {
const cleanOtp = otp.replace(/\D/g, "").slice(0, 6);

if (cleanOtp.length !== 6) {
  showToast(
    "Please enter a valid 6-digit OTP.",
    "warning",
    3200,
    "warning"
  );
  return;
}

try {
  setLoading(true);

  const response = await api.post("/auth/verify-otp", {
    email,
    otp: cleanOtp,
  });

  const data = response.data || {};

  if (!data.success) {
    showToast(
      data.message || "Login failed.",
      "error",
      3200,
      "invalid"
    );
    return;
  }

  if (data.role === "unregistered") {
    showToast(
      "No account found for this email. Please register first.",
      "warning",
      3200,
      "notfound"
    );
    setShowRegisterCard(true);
    return;
  }

  const role = data.role;
  const userId = data.user_id ?? data.id ?? data.user?.id ?? null;
  const providerId =
    data.provider_id ?? data.id ?? data.provider?.id ?? null;

  const loggedInAccount = {
    ...(data.user || data.provider || {}),
    id: role === "provider" ? providerId : userId,
    user_id: role === "user" ? userId : undefined,
    provider_id: role === "provider" ? providerId : undefined,
    full_name:
      data.full_name ??
      data.user?.full_name ??
      data.provider?.full_name ??
      "",
    email:
      data.email ??
      data.user?.email ??
      data.provider?.email ??
      email,
    phone:
      data.phone ??
      data.user?.phone ??
      data.provider?.phone ??
      "",
    city:
      data.city ??
      data.user?.city ??
      data.provider?.city ??
      "",
    role,
  };

  localStorage.clear();

  localStorage.setItem("isLoggedIn", "true");
  localStorage.setItem("role", role);
  localStorage.setItem("email", loggedInAccount.email || email);
  localStorage.setItem(
    "full_name",
    loggedInAccount.full_name || ""
  );
  localStorage.setItem(
    "user",
    JSON.stringify(loggedInAccount)
  );

  if (role === "provider" && providerId) {
    localStorage.setItem("provider_id", String(providerId));
  }

  if (role === "user" && userId) {
    localStorage.setItem("user_id", String(userId));
  }

  window.dispatchEvent(new Event("authChange"));

  setSvgPopup({
    icon: "success",
    title: "Login Successful",
    message: "You're all set. Redirecting you to your dashboard.",
    onOk: () =>
      navigate(
        role === "provider"
          ? "/provider-dashboard"
          : "/user-dashboard"
      ),
  });
} catch (error) {
  console.error("Login error:", error);
  showToast(
    error.response?.data?.detail ||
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

return (
<div className="login-page">
<div className="login-form-card">
<div className="login-avatar">
<img src="/image/logo2.jpeg" alt="NariBazar" />
</div>

    {!showRegisterCard ? (
      <>
        <div className="login-header">
          <button
            type="button"
            className="login-home-arrow"
            onClick={() => navigate("/")}
            aria-label="Go to Home"
            title="Go to Home"
          >
            <ArrowLeft size={18} strokeWidth={2.2} />
          </button>
          <h2>Welcome Back</h2>
          <p>
            Access your NariBazar account and continue exploring
            services and opportunities.
          </p>
        </div>

        <div className="field-label">Email Address</div>

        <div className="input-box email-entry-box">
          <span className="login-field-icon" aria-hidden="true">
            <Mail strokeWidth={1.8} />
          </span>

          <input
            type="email"
            placeholder="Enter Email Address"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setPassword("");
              setOtp("");
              setOtpSent(false);
            }}
          />
        </div>

        {isAdminEmail ? (
          <>
            <div className="field-label">
              Admin Password
            </div>

            <div className="input-box">
              <span
                className="login-field-icon"
                aria-hidden="true"
              >
                <Lock strokeWidth={1.8} />
              </span>

              <input
                type="password"
                placeholder="Enter Admin Password"
                value={password}
                onChange={(event) =>
                  setPassword(event.target.value)
                }
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    handleAdminLogin();
                  }
                }}
              />
            </div>

            <button
              className="main-btn"
              onClick={handleAdminLogin}
            >
              Login as Admin
            </button>
          </>
        ) : (
          <>
            <button
              className="otp-btn"
              onClick={handleSendOtp}
              disabled={loading}
            >
              {loading ? "Sending..." : "Send OTP"}
            </button>

            {otpSent && (
              <>
                <div className="input-box otp-entry-box">
                  <span
                    className="login-field-icon"
                    aria-hidden="true"
                  >
                    <KeyRound strokeWidth={1.8} />
                  </span>

                  <input
                    className="login-otp-input"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="Enter 6-digit OTP"
                    value={otp}
                    onChange={(event) =>
                      setOtp(
                        event.target.value
                          .replace(/\D/g, "")
                          .slice(0, 6)
                      )
                    }
                  />
                </div>

                <div className="login-options">
                  <label>
                    <input type="checkbox" />
                    Remember Me
                  </label>
                </div>

                <button
                  className="main-btn"
                  onClick={handleLogin}
                  disabled={loading}
                >
                  {loading ? "Verifying..." : "Verify & Login"}
                </button>
              </>
            )}
          </>
        )}

        <div className="divider">
          <span>OR</span>
        </div>

        <p className="switch-link">
          New to NariBazar?{" "}
          <span onClick={() => setShowRegisterCard(true)}>
            Register Now
          </span>
        </p>
      </>
    ) : (
      <>
        <div className="login-header">
          <h2>Create Account</h2>
          <p>Select how you want to join NariBazar</p>
        </div>

        <div className="register-options">
          <div
            className="register-option-card"
            onClick={() => navigate("/register?role=user")}
          >
            <Users className="register-option-icon" strokeWidth={2} />

            <h4>User Registration</h4>
          </div>

          <div
            className="register-option-card"
            onClick={() => navigate("/register?role=provider")}
          >
            <Briefcase className="register-option-icon" strokeWidth={2} />

            <h4>Service Provider</h4>
          </div>
        </div>

        <p className="switch-link">
          Already have an account?{" "}
          <span onClick={() => setShowRegisterCard(false)}>
            Login Here
          </span>
        </p>
      </>
    )}
  </div>

  {/* SVG confirm popup — OTP Sent / Login Successful */}
  {svgPopup &&
    createPortal(
      <SvgConfirmPopup
        icon={svgPopup.icon}
        title={svgPopup.title}
        message={svgPopup.message}
        onClose={closeSvgPopup}
      />,
      document.body
    )}
</div>

);
}

export default Login;