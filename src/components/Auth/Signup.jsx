import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  Snowflake,
  ArrowRight,
  X,
  Building2,
  ShieldCheck,
  Truck,
  Eye,
  EyeOff,
} from "lucide-react";
import { DEMO_CREDENTIALS } from "../../api/demoAuth";
import { searchIndianCities } from "../../api/citiesApi";
import { makeAccountEmail } from "../../utils/companyEmail";

export default function Signup({
  isOpen = true,
  onClose,
  initialMode = "signup",
  onAuthenticate,
}) {
  const [isLogin, setIsLogin] = useState(initialMode === "login");
  const [showPassword, setShowPassword] = useState(false);
  const [citySearch, setCitySearch] = useState("");
  const [cityPickerOpen, setCityPickerOpen] = useState(false);
  const [cityResults, setCityResults] = useState([]);
  const [cityLoading, setCityLoading] = useState(false);
  const [citySearchError, setCitySearchError] = useState("");

  // Form State
  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    role: "manager", // default
    password: "",
    confirmPassword: "",
    // Manager specific
    companyName: "",
    sourceAddress: "",
    cargoCategory: "Pharmaceuticals & Vaccines",
    // Worker specific
    companyId: "MCPE-001",
    vehicleId: "TRK-01",
    // Auditor specific
    facilityName: "",
    facilityType: "Hospital",
    licenseNo: "",
    // Common
    location: "Mumbai",
    phone: "",
    rememberMe: false,
  });

  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [generalError, setGeneralError] = useState("");

  useEffect(() => {
    setIsLogin(initialMode === "login");
    setErrors({});
    setGeneralError("");
  }, [initialMode, isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;

    const previousBodyOverflow = document.body.style.overflow;
    const previousRootOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousRootOverflow;
    };
  }, [isOpen]);

  useEffect(() => {
    const query = citySearch.trim();
    if (!cityPickerOpen || query.length < 2) {
      setCityResults([]);
      setCityLoading(false);
      setCitySearchError("");
      return undefined;
    }

    const controller = new AbortController();
    setCityResults([]);
    setCityLoading(true);
    setCitySearchError("");
    const timeoutId = window.setTimeout(async () => {
      try {
        const cities = await searchIndianCities(query, { signal: controller.signal });
        if (!controller.signal.aborted) setCityResults(cities);
      } catch (error) {
        if (error.name !== "AbortError") {
          setCityResults([]);
          setCitySearchError("Could not load city results. You can use the city you typed.");
        }
      } finally {
        if (!controller.signal.aborted) setCityLoading(false);
      }
    }, 300);

    return () => {
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [citySearch, cityPickerOpen]);

  if (!isOpen) return null;

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    const nextValue = name === "phone"
      ? value.replace(/\D/g, "").slice(0, 10)
      : type === "checkbox" ? checked : value;

    setFormData((prev) => {
      const next = { ...prev, [name]: nextValue };
      if (!isLogin) {
        if (name === "facilityName" && prev.role === "auditor") {
          next.email = makeAccountEmail(value, prev.location);
        }
        if (name === "role") {
          next.email = value === "auditor"
            ? makeAccountEmail(prev.facilityName, prev.location)
            : "";
        }
      }
      return next;
    });
    setErrors((prev) => ({
      ...prev,
      [name]: "",
      ...(name === "facilityName" ? { email: "" } : {}),
    }));
    setGeneralError("");
  };

  const handleQuickDemoSelect = (roleKey) => {
    const demo = DEMO_CREDENTIALS[roleKey];
    if (!demo) return;
    setFormData((prev) => ({
      ...prev,
      role: demo.role,
      email: roleKey === "worker" ? demo.phone : demo.email,
      password: demo.password,
    }));
    setErrors({});
    setGeneralError("");
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData.role) {
      newErrors.role = "Please select your role.";
    }

    if (isLogin) {
      if (!formData.email.trim()) {
        newErrors.email = formData.role === "worker"
          ? "Account ID or mobile number is required."
          : "Account ID or email is required.";
      } else if (formData.role === "worker" && /^[+\d\s().-]+$/.test(formData.email.trim()) && formData.email.replace(/\D/g, "").length < 10) {
        newErrors.email = "Enter a valid 10-digit mobile number or driver account ID.";
      }
      if (!formData.password) {
        newErrors.password = "Password is required.";
      }
    } else {
      // Sign up validations
      if (!formData.fullName.trim() || formData.fullName.trim().length < 2) {
        newErrors.fullName = "Full name is required (min 2 characters).";
      }

      if (!formData.email.trim()) {
        newErrors.email = "Email address is required.";
      } else if (!/^[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9](?:[A-Z0-9-]*[A-Z0-9])?(?:\.[A-Z0-9](?:[A-Z0-9-]*[A-Z0-9])?)+$/i.test(formData.email.trim())) {
        newErrors.email = "Please enter a valid email address.";
      }

      if (!formData.password) {
        newErrors.password = "Password is required.";
      } else if (formData.password.length < 6) {
        newErrors.password = "Password must be at least 6 characters.";
      }

      if (!formData.confirmPassword) {
        newErrors.confirmPassword = "Confirm password is required.";
      } else if (formData.password !== formData.confirmPassword) {
        newErrors.confirmPassword = "Passwords do not match.";
      }

      if (formData.phone && !/^\d{10}$/.test(formData.phone)) {
        newErrors.phone = "Enter a valid 10-digit phone number.";
      }

      // Role specific fields
      if (formData.role === "manager") {
        if (!formData.companyName.trim()) {
          newErrors.companyName = "Company name is required for Managers.";
        }
      } else if (formData.role === "worker") {
        if (!formData.companyId.trim()) {
          newErrors.companyId = "Company / Fleet ID is required for Drivers.";
        }
        if (!formData.vehicleId.trim()) {
          newErrors.vehicleId = "Assigned Vehicle ID is required (e.g. TRK-01).";
        }
        if (!/^\d{10}$/.test(formData.phone)) {
          newErrors.phone = "Enter a 10-digit mobile number for driver sign-in.";
        }
      } else if (formData.role === "auditor") {
        if (!formData.facilityName.trim()) {
          newErrors.facilityName = "Receiving facility name is required for Auditors.";
        }
      }
    }

    return newErrors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setGeneralError("");

    const validationErrors = validateForm();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setLoading(true);
    try {
      if (isLogin) {
        if (onAuthenticate) {
          await onAuthenticate({
            role: formData.role,
            identifier: formData.email.trim(),
            password: formData.password,
            isSignup: false,
          });
        }
      } else {
        // Sign up
        if (onAuthenticate) {
          await onAuthenticate({
            ...formData,
            ...(formData.role === "auditor"
                ? { email: makeAccountEmail(formData.facilityName, formData.location) }
                : {}),
            isSignup: true,
          });
        }
      }
      onClose?.();
    } catch (err) {
      setGeneralError(err.message || "Authentication failed. Please verify your details.");
    } finally {
      setLoading(false);
    }
  };

  const switchMode = (loginState) => {
    setIsLogin(loginState);
    setCitySearch("");
    setCityPickerOpen(false);
    setErrors({});
    setGeneralError("");
    setFormData((prev) => ({
      ...prev,
      role: !loginState && prev.role === "worker" ? "manager" : prev.role,
      email: !loginState && prev.role === "auditor"
          ? makeAccountEmail(prev.facilityName, prev.location)
          : "",
      password: "",
      confirmPassword: "",
    }));
  };

  const selectCity = (city) => {
    const cityName = typeof city === "string" ? city : city.name;
    setFormData((prev) => ({
      ...prev,
      location: cityName,
      ...(prev.role === "auditor" ? { email: makeAccountEmail(prev.facilityName, cityName) } : {}),
    }));
    setCitySearch("");
    setCityPickerOpen(false);
    setErrors((prev) => ({ ...prev, location: "" }));
  };

  const renderCityPicker = (label) => (
    <div className="auth-field auth-city-picker">
      <label htmlFor="location">{label}</label>
      <input
        id="location"
        type="search"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={cityPickerOpen}
        aria-controls="signup-city-options"
        autoComplete="off"
        value={cityPickerOpen ? citySearch : formData.location}
        placeholder="Search for a city..."
        onFocus={() => {
          setCitySearch("");
          setCityPickerOpen(true);
        }}
        onChange={(event) => {
          setCitySearch(event.target.value);
          setCityPickerOpen(true);
        }}
        onBlur={() => {
          window.setTimeout(() => {
            setCityPickerOpen(false);
            setCitySearch("");
          }, 120);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") setCityPickerOpen(false);
          if (event.key === "Enter" && cityPickerOpen) {
            event.preventDefault();
            if (cityResults.length > 0) selectCity(cityResults[0]);
            else if (!cityLoading && citySearch.trim().length >= 2) selectCity(citySearch.trim());
          }
        }}
        aria-label={`${label} search`}
      />
      {cityPickerOpen && (
        <div id="signup-city-options" className="auth-city-options" role="listbox">
          {cityLoading ? (
            <div className="auth-city-empty" role="status">Searching cities…</div>
          ) : citySearchError ? (
            <>
              <div className="auth-city-empty" role="status">{citySearchError}</div>
              {citySearch.trim().length >= 2 && (
                <button
                  type="button"
                  role="option"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => selectCity(citySearch.trim())}
                >
                  Use “{citySearch.trim()}”
                </button>
              )}
            </>
          ) : citySearch.trim().length < 2 ? (
            <div className="auth-city-empty" role="status">Type at least 2 letters to search Indian cities.</div>
          ) : cityResults.length > 0 ? cityResults.map((city) => (
            <button
              key={`${city.id || city.name}-${city.region}`}
              type="button"
              role="option"
              aria-selected={city.name === formData.location}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => selectCity(city)}
            >
              {city.region ? `${city.name}, ${city.region}` : city.name}
            </button>
          )) : (
            <>
              <div className="auth-city-empty" role="status">No matching Indian city found.</div>
              <button
                type="button"
                role="option"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => selectCity(citySearch.trim())}
              >
                Use “{citySearch.trim()}”
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );

  const emailField = (
    <div className="auth-field">
      <label htmlFor="email">
        {isLogin
          ? formData.role === "worker" ? "Account ID or Mobile Number" : "Account ID or Email"
          : formData.role === "manager"
            ? "Company Email Address"
            : formData.role === "auditor"
              ? "Facility Account Email"
              : "Professional Email Address"}
      </label>
      <input
        type={isLogin ? "text" : "email"}
        id="email"
        name="email"
        value={formData.email}
        onChange={handleChange}
        readOnly={!isLogin && formData.role === "auditor"}
        placeholder={isLogin
          ? formData.role === "worker"
            ? `10-digit mobile number or ${DEMO_CREDENTIALS.worker.id}`
            : formData.role === "auditor"
              ? "Enter your generated account ID or facility email"
              : "Enter your generated account ID or company email"
          : formData.role === "worker"
            ? "name@company.com"
            : formData.role === "manager" ? "name@company.com" : "Generated from facility name and city"}
        className={errors.email ? "auth-input-error" : ""}
      />
      {!isLogin && formData.role === "auditor" && (
        <small className="auth-field-hint">
          This facility-based login email is generated for this account. Use it to sign in.
        </small>
      )}
      {errors.email && <span className="auth-error">{errors.email}</span>}
    </div>
  );

  return createPortal(
    <div className="auth-overlay" onClick={onClose}>
      <div
        className={`auth-card ${isLogin ? "auth-login-card" : "auth-signup-card"}`}
        style={{
          maxWidth: "560px",
          maxHeight: isLogin ? "none" : "90vh",
          height: isLogin ? "max-content" : "fit-content",
          flex: "none",
          overflowY: isLogin ? "visible" : "auto",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {onClose && (
          <button
            type="button"
            className="auth-close-btn"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={18} />
          </button>
        )}

        <div className="auth-bg-glow auth-bg-glow-one"></div>
        <div className="auth-bg-glow auth-bg-glow-two"></div>
        <div className="auth-grid-background"></div>

        {/* Brand Header */}
        <div className="auth-logo">
          <span className="auth-logo-icon">
            <Snowflake size={20} />
          </span>
          <span>
            CryoGuard <b>AI</b>
          </span>
        </div>

        {/* Mode Switch Tabs */}
        <div className="auth-mode-tabs">
          <button
            type="button"
            className={`auth-mode-btn ${isLogin ? "active" : ""}`}
            onClick={() => switchMode(true)}
          >
            Sign In
          </button>
          <button
            type="button"
            className={`auth-mode-btn ${!isLogin ? "active" : ""}`}
            onClick={() => switchMode(false)}
          >
            Sign Up
          </button>
        </div>

        {/* Heading */}
        <div className="auth-heading">
          <span className="auth-label">
            {isLogin ? "UNBROKEN COLD CHAIN ACCESS" : "JOIN CRYOGUARD PLATFORM"}
          </span>
          <h1>{isLogin ? "Log In to Your Portal" : "Create Professional Account"}</h1>
          <p>
            {isLogin
              ? "Select your operational role and enter your authorized credentials."
              : "Register as a Cold-Chain Manager or Facility Auditor to manage and verify live shipments."}
          </p>
        </div>

        {generalError && (
          <div
            style={{
              padding: "10px 14px",
              background: "rgba(239, 68, 68, 0.12)",
              border: "1px solid rgba(239, 68, 68, 0.3)",
              borderRadius: "8px",
              color: "#f87171",
              fontSize: "13px",
              marginBottom: "16px",
            }}
          >
            {generalError}
          </div>
        )}

        {/* Quick Demo Selector for Sign In */}
        {isLogin && (
          <div style={{ marginBottom: "10px" }}>
            <div style={{ fontSize: "10.5px", fontWeight: 700, color: "var(--cyan)", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: "6px" }}>
              Quick Demo Logins (Click to autofill)
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "6px" }}>
              <button
                type="button"
                onClick={() => handleQuickDemoSelect("manager")}
                style={{
                  padding: "6px 4px",
                  background: formData.role === "manager" && formData.email === DEMO_CREDENTIALS.manager.email ? "rgba(56, 189, 248, 0.2)" : "rgba(15, 23, 42, 0.8)",
                  border: formData.role === "manager" && formData.email === DEMO_CREDENTIALS.manager.email ? "1px solid #38bdf8" : "1px solid #334155",
                  borderRadius: "6px",
                  color: "#e2e8f0",
                  cursor: "pointer",
                  fontSize: "11px",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: "2px",
                }}
              >
                <Building2 size={14} color="#38bdf8" />
                <span style={{ fontWeight: 600 }}>Manager</span>
                <span style={{ fontSize: "9px", color: "#94a3b8" }}>Arvind (MCPE)</span>
              </button>

              <button
                type="button"
                onClick={() => handleQuickDemoSelect("worker")}
                style={{
                  padding: "6px 4px",
                  background: formData.role === "worker" && formData.email === DEMO_CREDENTIALS.worker.phone ? "rgba(34, 197, 94, 0.2)" : "rgba(15, 23, 42, 0.8)",
                  border: formData.role === "worker" && formData.email === DEMO_CREDENTIALS.worker.phone ? "1px solid #22c55e" : "1px solid #334155",
                  borderRadius: "6px",
                  color: "#e2e8f0",
                  cursor: "pointer",
                  fontSize: "11px",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: "2px",
                }}
              >
                <Truck size={14} color="#22c55e" />
                <span style={{ fontWeight: 600 }}>Driver</span>
                <span style={{ fontSize: "9px", color: "#94a3b8" }}>Priya · {DEMO_CREDENTIALS.worker.phone}</span>
              </button>

              <button
                type="button"
                onClick={() => handleQuickDemoSelect("auditor")}
                style={{
                  padding: "6px 4px",
                  background: formData.role === "auditor" && formData.email === DEMO_CREDENTIALS.auditor.email ? "rgba(168, 85, 247, 0.2)" : "rgba(15, 23, 42, 0.8)",
                  border: formData.role === "auditor" && formData.email === DEMO_CREDENTIALS.auditor.email ? "1px solid #a855f7" : "1px solid #334155",
                  borderRadius: "6px",
                  color: "#e2e8f0",
                  cursor: "pointer",
                  fontSize: "11px",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: "2px",
                }}
              >
                <ShieldCheck size={14} color="#a855f7" />
                <span style={{ fontWeight: 600 }}>Auditor</span>
                <span style={{ fontSize: "9px", color: "#94a3b8" }}>Kabir (Pune Hub)</span>
              </button>
            </div>
          </div>
        )}

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          {/* Role Selection */}
          <div className="auth-field">
            <label htmlFor="role">
              {isLogin ? "Operational Role" : "Register As"}
            </label>
            <select
              id="role"
              name="role"
              value={formData.role}
              onChange={handleChange}
              className={errors.role ? "auth-input-error" : ""}
            >
              <option value="manager">Company Manager (Fleet & Operations)</option>
              <option value="auditor">Receiving Facility Auditor (Quality & Intake)</option>
              {isLogin && <option value="worker">Driver</option>}
            </select>
            {errors.role && <span className="auth-error">{errors.role}</span>}
          </div>

          {/* SIGN UP ONLY: Full Name */}
          {!isLogin && (
            <div className="auth-field">
              <label htmlFor="fullName">Full Name</label>
              <input
                type="text"
                id="fullName"
                name="fullName"
                value={formData.fullName}
                onChange={handleChange}
                placeholder="e.g. Dr. Rajesh Sharma"
                className={errors.fullName ? "auth-input-error" : ""}
              />
              {errors.fullName && <span className="auth-error">{errors.fullName}</span>}
            </div>
          )}

          {/* Login and manager signup use an entered email; auditor signup generates one from facility + city. */}
          {(isLogin || formData.role === "worker") && emailField}

          {/* SIGN UP ONLY: Role Specific Details */}
          {!isLogin && formData.role === "manager" && (
            <>
              <div className="auth-field">
                <label htmlFor="companyName">Company / Producer Name</label>
                <input
                  type="text"
                  id="companyName"
                  name="companyName"
                  value={formData.companyName}
                  onChange={handleChange}
                  placeholder="e.g. Mumbai Coastal Protein Exports"
                  className={errors.companyName ? "auth-input-error" : ""}
                />
                {errors.companyName && <span className="auth-error">{errors.companyName}</span>}
              </div>

              {emailField}

              <div className="auth-field">
                <label htmlFor="cargoCategory">Primary Cargo Type</label>
                <select
                  id="cargoCategory"
                  name="cargoCategory"
                  value={formData.cargoCategory}
                  onChange={handleChange}
                >
                  <option value="Pharmaceuticals & Vaccines">Pharmaceuticals & Vaccines</option>
                  <option value="Frozen Foods & Meat">Frozen Foods & Meat</option>
                  <option value="Dairy & Ice Cream">Dairy & Ice Cream</option>
                  <option value="Fresh Produce">Fresh Produce</option>
                </select>
              </div>

              <div className="auth-field">
                <label htmlFor="sourceAddress">Primary Dispatch Hub Address</label>
                <input
                  type="text"
                  id="sourceAddress"
                  name="sourceAddress"
                  value={formData.sourceAddress}
                  onChange={handleChange}
                  placeholder="Street address, city, state, PIN code"
                />
              </div>

              <div className="auth-location-row">
                {renderCityPicker("Headquarters / City")}

                <div className="auth-field">
                  <label htmlFor="phone">Contact Phone</label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    pattern="[0-9]{10}"
                    maxLength={10}
                    id="phone"
                    name="phone"
                    value={formData.phone}
                    onChange={handleChange}
                    placeholder="10-digit phone number"
                    className={errors.phone ? "auth-input-error" : ""}
                  />
                  {errors.phone && <span className="auth-error">{errors.phone}</span>}
                </div>
              </div>
            </>
          )}

          {!isLogin && formData.role === "worker" && (
            <>
              <div className="auth-location-row">
                <div className="auth-field">
                  <label htmlFor="companyId">Fleet / Company ID</label>
                  <input
                    type="text"
                    id="companyId"
                    name="companyId"
                    value={formData.companyId}
                    onChange={handleChange}
                    placeholder="e.g. MCPE-001"
                    className={errors.companyId ? "auth-input-error" : ""}
                  />
                  {errors.companyId && <span className="auth-error">{errors.companyId}</span>}
                </div>

                <div className="auth-field">
                  <label htmlFor="vehicleId">Assigned Vehicle ID</label>
                  <input
                    type="text"
                    id="vehicleId"
                    name="vehicleId"
                    value={formData.vehicleId}
                    onChange={handleChange}
                    placeholder="e.g. TRK-01"
                    className={errors.vehicleId ? "auth-input-error" : ""}
                  />
                  {errors.vehicleId && <span className="auth-error">{errors.vehicleId}</span>}
                </div>
              </div>

              <div className="auth-location-row">
                {renderCityPicker("Base Hub / City")}

                <div className="auth-field">
                  <label htmlFor="phone">Driver Phone</label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    pattern="[0-9]{10}"
                    maxLength={10}
                    id="phone"
                    name="phone"
                    value={formData.phone}
                    onChange={handleChange}
                    placeholder="10-digit phone number"
                    className={errors.phone ? "auth-input-error" : ""}
                  />
                  {errors.phone && <span className="auth-error">{errors.phone}</span>}
                </div>
              </div>
            </>
          )}

          {!isLogin && formData.role === "auditor" && (
            <>
              <div className="auth-field">
                <label htmlFor="facilityName">Receiving Facility</label>
                <input
                  type="text"
                  id="facilityName"
                  name="facilityName"
                  value={formData.facilityName}
                  onChange={handleChange}
                  placeholder="e.g. AIIMS or Pune Vaccine Distribution Hub"
                  className={errors.facilityName ? "auth-input-error" : ""}
                />
                {errors.facilityName && <span className="auth-error">{errors.facilityName}</span>}
              </div>

              {emailField}

              <div className="auth-location-row">
                <div className="auth-field">
                  <label htmlFor="facilityType">Facility Type</label>
                  <select
                    id="facilityType"
                    name="facilityType"
                    value={formData.facilityType}
                    onChange={handleChange}
                  >
                    <option value="Hospital">Hospital / Clinical Center</option>
                    <option value="Warehouse">Cold-Chain Distribution Warehouse</option>
                    <option value="Cold Store">Depot / Cold Storage Facility</option>
                  </select>
                </div>

                {renderCityPicker("Facility City")}
              </div>

              <div className="auth-field">
                <label htmlFor="licenseNo">Auditor License / Registration ID</label>
                <input
                  type="text"
                  id="licenseNo"
                  name="licenseNo"
                  value={formData.licenseNo}
                  onChange={handleChange}
                  placeholder="e.g. LIC-QA-8821 or Medical Council ID"
                />
              </div>
            </>
          )}

          {/* Password */}
          <div className="auth-field">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <label htmlFor="password">Password</label>
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                style={{
                  background: "none",
                  border: "none",
                  color: "#94a3b8",
                  cursor: "pointer",
                  fontSize: "11px",
                  display: "flex",
                  alignItems: "center",
                  gap: "4px",
                }}
              >
                {showPassword ? <EyeOff size={13} /> : <Eye size={13} />}
                <span>{showPassword ? "Hide" : "Show"}</span>
              </button>
            </div>
            <input
              type={showPassword ? "text" : "password"}
              id="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              placeholder={isLogin ? "Enter password (demo: password123)" : "Create a password (min 6 chars)"}
              className={errors.password ? "auth-input-error" : ""}
            />
            {errors.password && <span className="auth-error">{errors.password}</span>}
          </div>

          {/* Confirm Password (Sign up only) */}
          {!isLogin && (
            <div className="auth-field">
              <label htmlFor="confirmPassword">Confirm Password</label>
              <input
                type={showPassword ? "text" : "password"}
                id="confirmPassword"
                name="confirmPassword"
                value={formData.confirmPassword}
                onChange={handleChange}
                placeholder="Re-enter password"
                className={errors.confirmPassword ? "auth-input-error" : ""}
              />
              {errors.confirmPassword && (
                <span className="auth-error">{errors.confirmPassword}</span>
              )}
            </div>
          )}

          {/* Remember me for login */}
          {isLogin && (
            <div className="auth-options">
              <label className="auth-checkbox">
                <input
                  type="checkbox"
                  name="rememberMe"
                  checked={formData.rememberMe}
                  onChange={handleChange}
                />
                <span>Remember me</span>
              </label>
              <span className="auth-forgot" style={{ fontSize: "11px", color: "#94a3b8" }}>
                Default password: <b>password123</b>
              </span>
            </div>
          )}

          <button type="submit" className="auth-submit" disabled={loading}>
            <span>
              {loading
                ? "Connecting…"
                : isLogin
                ? `Enter ${formData.role === "manager" ? "Manager" : formData.role === "auditor" ? "Auditor" : "Driver"} Portal`
                : `Register as ${formData.role === "manager" ? "Manager" : "Auditor"}`}
            </span>
            <ArrowRight size={17} />
          </button>
        </form>

        <div className="auth-switch">
          <span>
            {isLogin ? "Need a new portal account?" : "Already registered?"}
          </span>
          <button
            type="button"
            className="auth-switch-btn"
            onClick={() => switchMode(!isLogin)}
          >
            {isLogin ? "Create New Portal Account" : "Sign In to Portal"}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
