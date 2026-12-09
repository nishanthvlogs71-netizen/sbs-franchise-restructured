"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Building2,
  CheckCircle2,
  GitBranch,
  KeyRound,
  LogOut,
  ShieldCheck,
  Store,
  UserCheck,
} from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import Button from "@/components/ui/Button";
import {
  PORTAL_AUTH_EVENT,
  PORTAL_TOKEN_KEY,
  PORTAL_USER_KEY,
  apiFetchJson,
  persistPortalSession,
  type PortalUser,
} from "@/lib/phpApi";
import { ApiError, friendlyErrorMessage } from "@/lib/apiErrors";
import { cn } from "@/lib/cn";

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(PORTAL_AUTH_EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(PORTAL_AUTH_EVENT, cb);
  };
}
function getTokenSnap() {
  return sessionStorage.getItem(PORTAL_TOKEN_KEY);
}
function getUserSnap() {
  return sessionStorage.getItem(PORTAL_USER_KEY);
}
function getServerNull() {
  return null;
}

export default function AuthPortal() {
  const router = useRouter();
  const token = useSyncExternalStore(subscribe, getTokenSnap, getServerNull);
  const rawUser = useSyncExternalStore(subscribe, getUserSnap, getServerNull);

  let currentUser: PortalUser | null = null;
  if (rawUser) {
    try {
      currentUser = JSON.parse(rawUser) as PortalUser;
    } catch {
      currentUser = null;
    }
  }

  const [mode, setMode] = useState<"login" | "register">("login");
  const [role, setRole] = useState<"franchisee" | "franchisor">("franchisee");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [city, setCity] = useState("");
  const [stateName, setStateName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [website, setWebsite] = useState("");
  const [occupation, setOccupation] = useState("");
  const [investmentMin, setInvestmentMin] = useState("");
  const [investmentMax, setInvestmentMax] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Profile fields when authenticated
  const [profName, setProfName] = useState("");
  const [profPhone, setProfPhone] = useState("");
  const [profCity, setProfCity] = useState("");
  const [profState, setProfState] = useState("");
  const [profCompany, setProfCompany] = useState("");
  const [profOccupation, setProfOccupation] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  useEffect(() => {
    if (!token) return;
    apiFetchJson<{
      success: boolean;
      user: PortalUser;
      profile: Record<string, string | number | null> | null;
    }>("/api/auth-profile.php", { token })
      .then((res) => {
        setProfName(res.user.fullName || "");
        setProfPhone(res.user.phone || "");
        if (res.profile) {
          setProfCity(String(res.profile.city ?? ""));
          setProfState(String(res.profile.state ?? ""));
          setProfCompany(String(res.profile.company_name ?? ""));
          setProfOccupation(String(res.profile.occupation ?? ""));
        }
      })
      .catch((err: unknown) => {
        if (err instanceof ApiError && err.status === 401) {
          persistPortalSession(null, null);
          return;
        }
        setErrorMsg(
          friendlyErrorMessage(err, "/api/auth-profile.php", "Unable to load profile.")
        );
      });
  }, [token]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      const res = await apiFetchJson<{
        success: boolean;
        token: string;
        user: PortalUser;
      }>("/api/auth-login.php", {
        method: "POST",
        body: { email, password },
      });
      persistPortalSession(res.token, res.user);
      setSuccessMsg(`Signed in as ${res.user.fullName} (${res.user.role}).`);
      const target =
        res.user.role === "franchisor"
          ? "/franchisor"
          : res.user.role === "branch_manager"
            ? "/branches"
            : "/franchisee";
      router.push(target);
    } catch (err) {
      setErrorMsg(
        friendlyErrorMessage(err, "/api/auth-login.php", "Sign in failed.")
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      const res = await apiFetchJson<{
        success: boolean;
        token: string;
        user: PortalUser;
        message?: string;
      }>("/api/auth-register.php", {
        method: "POST",
        body: {
          role,
          fullName,
          email,
          phone,
          password,
          city,
          state: stateName,
          companyName: role === "franchisor" ? companyName : undefined,
          website: role === "franchisor" ? website : undefined,
          occupation: role === "franchisee" ? occupation : undefined,
          investmentMin: role === "franchisee" ? investmentMin : undefined,
          investmentMax: role === "franchisee" ? investmentMax : undefined,
        },
      });
      persistPortalSession(res.token, res.user);
      setSuccessMsg(res.message || "Registration successful.");
      router.push(role === "franchisor" ? "/franchisor" : "/franchisee");
    } catch (err) {
      setErrorMsg(
        friendlyErrorMessage(
          err,
          "/api/auth-register.php",
          "Registration failed."
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      await apiFetchJson("/api/auth-profile.php", {
        method: "PATCH",
        token,
        body: {
          fullName: profName,
          phone: profPhone,
          city: profCity,
          state: profState,
          companyName: profCompany,
          occupation: profOccupation,
          currentPassword: newPassword ? currentPassword : undefined,
          newPassword: newPassword || undefined,
        },
      });
      if (currentUser) {
        persistPortalSession(token, {
          ...currentUser,
          fullName: profName,
          phone: profPhone,
        });
      }
      setCurrentPassword("");
      setNewPassword("");
      setSuccessMsg("Profile updated successfully.");
    } catch (err) {
      setErrorMsg(
        friendlyErrorMessage(err, "/api/auth-profile.php", "Update failed.")
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    if (token) {
      try {
        await apiFetchJson("/api/auth-logout.php", { method: "POST", token });
      } catch {
        // Proceed with client logout regardless
      }
    }
    persistPortalSession(null, null);
    setSuccessMsg("Signed out.");
  };

  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <Navbar />
      <main className="flex-1 py-10 sm:py-14">
        <div className="container-page max-w-4xl">
          {token && currentUser ? (
            <div className="space-y-6">
              <div className="flex flex-col justify-between gap-4 rounded-card border border-line bg-white p-6 shadow-card sm:flex-row sm:items-center">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-royal-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-royal-700">
                    <UserCheck className="size-3.5" />
                    Signed in as {currentUser.role.replace("_", " ")}
                  </span>
                  <h1 className="mt-2 text-2xl font-bold text-navy-900">
                    {currentUser.fullName}
                  </h1>
                  <p className="text-sm text-muted">{currentUser.email}</p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {currentUser.role === "franchisor" && (
                    <Button href="/franchisor" size="sm" withArrow>
                      <Building2 className="size-4" />
                      Franchisor Portal
                    </Button>
                  )}
                  {currentUser.role === "franchisee" && (
                    <Button href="/franchisee" size="sm" withArrow>
                      <Store className="size-4" />
                      Franchisee Portal
                    </Button>
                  )}
                  <Button href="/branches" variant="secondary" size="sm">
                    <GitBranch className="size-4" />
                    Branches
                  </Button>
                  <button
                    type="button"
                    onClick={() => void handleLogout()}
                    className="inline-flex items-center gap-1.5 rounded-full border border-red-200 px-4 py-2 text-xs font-semibold text-red-600 hover:bg-red-50"
                  >
                    <LogOut className="size-3.5" />
                    Sign Out
                  </button>
                </div>
              </div>

              <form
                onSubmit={handleProfileSave}
                className="rounded-card border border-line bg-white p-6 shadow-card sm:p-8"
              >
                <h2 className="text-xl font-bold text-navy-900">
                  Manage Profile & Security
                </h2>
                <p className="mt-1 text-sm text-muted">
                  Changes sync directly with your MySQL portal account.
                </p>

                {errorMsg && (
                  <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
                    {errorMsg}
                  </p>
                )}
                {successMsg && (
                  <p className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
                    <CheckCircle2 className="size-4" />
                    {successMsg}
                  </p>
                )}

                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold uppercase text-muted">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={profName}
                      onChange={(e) => setProfName(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-line bg-surface px-4 py-2.5 text-sm text-navy-900 outline-none focus:border-royal-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase text-muted">
                      Phone
                    </label>
                    <input
                      type="tel"
                      value={profPhone}
                      onChange={(e) => setProfPhone(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-line bg-surface px-4 py-2.5 text-sm text-navy-900 outline-none focus:border-royal-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase text-muted">
                      City
                    </label>
                    <input
                      type="text"
                      value={profCity}
                      onChange={(e) => setProfCity(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-line bg-surface px-4 py-2.5 text-sm text-navy-900 outline-none focus:border-royal-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase text-muted">
                      State
                    </label>
                    <input
                      type="text"
                      value={profState}
                      onChange={(e) => setProfState(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-line bg-surface px-4 py-2.5 text-sm text-navy-900 outline-none focus:border-royal-600"
                    />
                  </div>
                  {currentUser.role === "franchisor" ? (
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold uppercase text-muted">
                        Company / Brand Name
                      </label>
                      <input
                        type="text"
                        value={profCompany}
                        onChange={(e) => setProfCompany(e.target.value)}
                        className="mt-1.5 w-full rounded-xl border border-line bg-surface px-4 py-2.5 text-sm text-navy-900 outline-none focus:border-royal-600"
                      />
                    </div>
                  ) : (
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold uppercase text-muted">
                        Occupation / Background
                      </label>
                      <input
                        type="text"
                        value={profOccupation}
                        onChange={(e) => setProfOccupation(e.target.value)}
                        className="mt-1.5 w-full rounded-xl border border-line bg-surface px-4 py-2.5 text-sm text-navy-900 outline-none focus:border-royal-600"
                      />
                    </div>
                  )}
                </div>

                <div className="mt-6 border-t border-line pt-5">
                  <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-navy-900">
                    <KeyRound className="size-3.5 text-royal-600" />
                    Change Password (Optional)
                  </p>
                  <div className="mt-3 grid gap-4 sm:grid-cols-2">
                    <input
                      type="password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Current password"
                      className="w-full rounded-xl border border-line bg-surface px-4 py-2.5 text-sm text-navy-900 outline-none focus:border-royal-600"
                    />
                    <input
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="New password (8+ chars)"
                      className="w-full rounded-xl border border-line bg-surface px-4 py-2.5 text-sm text-navy-900 outline-none focus:border-royal-600"
                    />
                  </div>
                </div>

                <div className="mt-6">
                  <Button type="submit" loading={submitting}>
                    Save Profile Changes
                  </Button>
                </div>
              </form>
            </div>
          ) : (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="rounded-card bg-brand-gradient p-6 text-white shadow-card lg:col-span-5 sm:p-8">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-gold-400/20 px-3 py-1 text-xs font-semibold text-gold-300">
                  <ShieldCheck className="size-3.5" />
                  SBS Partner Ecosystem
                </span>
                <h1 className="mt-4 text-2xl font-bold text-white sm:text-3xl">
                  Franchisor &amp; Franchisee Portal
                </h1>
                <p className="mt-3 text-sm leading-relaxed text-royal-100/85">
                  Create your partner account to submit applications, upload
                  documents, publish franchise brands, or manage branch
                  operations.
                </p>

                <ul className="mt-6 space-y-3 text-sm text-royal-100/90">
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-gold-400" />
                    <span>
                      <strong>Franchisees:</strong> Browse brands, submit
                      applications, upload KYC docs &amp; track live status.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-gold-400" />
                    <span>
                      <strong>Franchisors:</strong> Publish franchise brands,
                      packages, media &amp; review incoming applications.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-gold-400" />
                    <span>
                      <strong>Branch Managers:</strong> Log monthly performance
                      &amp; monitor branch analytics.
                    </span>
                  </li>
                </ul>

                <div className="mt-8 border-t border-white/15 pt-4 text-xs text-royal-200/80">
                  Are you an SBS System Administrator?{" "}
                  <Link href="/admin" className="font-bold text-gold-300 underline">
                    Open Admin Panel
                  </Link>
                </div>
              </div>

              <div className="rounded-card border border-line bg-white p-6 shadow-card lg:col-span-7 sm:p-8">
                <div className="flex gap-2 rounded-full bg-surface p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setMode("login");
                      setErrorMsg(null);
                    }}
                    className={cn(
                      "flex-1 rounded-full py-2 text-sm font-semibold transition",
                      mode === "login"
                        ? "bg-navy-900 text-gold-300"
                        : "text-muted hover:text-navy-900"
                    )}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode("register");
                      setErrorMsg(null);
                    }}
                    className={cn(
                      "flex-1 rounded-full py-2 text-sm font-semibold transition",
                      mode === "register"
                        ? "bg-navy-900 text-gold-300"
                        : "text-muted hover:text-navy-900"
                    )}
                  >
                    Create Account
                  </button>
                </div>

                {errorMsg && (
                  <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
                    {errorMsg}
                  </p>
                )}
                {successMsg && (
                  <p className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
                    {successMsg}
                  </p>
                )}

                {mode === "login" ? (
                  <form onSubmit={handleLogin} className="mt-6 space-y-4">
                    <div>
                      <label className="block text-sm font-semibold text-navy-900">
                        Email Address
                      </label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="partner@example.com"
                        className="mt-1.5 w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm text-navy-900 outline-none focus:border-royal-600 focus:bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-navy-900">
                        Password
                      </label>
                      <input
                        type="password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="mt-1.5 w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm text-navy-900 outline-none focus:border-royal-600 focus:bg-white"
                      />
                    </div>
                    <Button type="submit" fullWidth size="lg" loading={submitting}>
                      Sign In to Portal
                    </Button>
                  </form>
                ) : (
                  <form onSubmit={handleRegister} className="mt-6 space-y-4">
                    <div>
                      <label className="block text-sm font-semibold text-navy-900">
                        Account Role
                      </label>
                      <div className="mt-1.5 grid grid-cols-2 gap-3">
                        {(["franchisee", "franchisor"] as const).map((r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => setRole(r)}
                            className={cn(
                              "rounded-xl border px-4 py-2.5 text-left text-sm font-semibold transition",
                              role === r
                                ? "border-royal-600 bg-royal-50 text-royal-700"
                                : "border-line bg-surface text-muted"
                            )}
                          >
                            {r === "franchisee" ? "Franchisee (Partner)" : "Franchisor (Brand Owner)"}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-semibold uppercase text-muted">
                          Full Name *
                        </label>
                        <input
                          type="text"
                          required
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-navy-900 outline-none focus:border-royal-600"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold uppercase text-muted">
                          Phone *
                        </label>
                        <input
                          type="tel"
                          required
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+91 98765 43210"
                          className="mt-1 w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-navy-900 outline-none focus:border-royal-600"
                        />
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-semibold uppercase text-muted">
                          Email Address *
                        </label>
                        <input
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-navy-900 outline-none focus:border-royal-600"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold uppercase text-muted">
                          Password (8+ chars) *
                        </label>
                        <input
                          type="password"
                          required
                          minLength={8}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-navy-900 outline-none focus:border-royal-600"
                        />
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-semibold uppercase text-muted">
                          City
                        </label>
                        <input
                          type="text"
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-navy-900 outline-none focus:border-royal-600"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold uppercase text-muted">
                          State
                        </label>
                        <input
                          type="text"
                          value={stateName}
                          onChange={(e) => setStateName(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-navy-900 outline-none focus:border-royal-600"
                        />
                      </div>
                    </div>

                    {role === "franchisor" ? (
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <label className="block text-xs font-semibold uppercase text-muted">
                            Company / Brand Org Name *
                          </label>
                          <input
                            type="text"
                            required
                            value={companyName}
                            onChange={(e) => setCompanyName(e.target.value)}
                            className="mt-1 w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-navy-900 outline-none focus:border-royal-600"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold uppercase text-muted">
                            Website (Optional)
                          </label>
                          <input
                            type="url"
                            value={website}
                            onChange={(e) => setWebsite(e.target.value)}
                            placeholder="https://"
                            className="mt-1 w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-navy-900 outline-none focus:border-royal-600"
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="grid gap-4 sm:grid-cols-3">
                        <div>
                          <label className="block text-xs font-semibold uppercase text-muted">
                            Occupation
                          </label>
                          <input
                            type="text"
                            value={occupation}
                            onChange={(e) => setOccupation(e.target.value)}
                            placeholder="Entrepreneur / IT"
                            className="mt-1 w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-navy-900 outline-none focus:border-royal-600"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold uppercase text-muted">
                            Min Budget (₹)
                          </label>
                          <input
                            type="number"
                            value={investmentMin}
                            onChange={(e) => setInvestmentMin(e.target.value)}
                            placeholder="100000"
                            className="mt-1 w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-navy-900 outline-none focus:border-royal-600"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold uppercase text-muted">
                            Max Budget (₹)
                          </label>
                          <input
                            type="number"
                            value={investmentMax}
                            onChange={(e) => setInvestmentMax(e.target.value)}
                            placeholder="500000"
                            className="mt-1 w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-navy-900 outline-none focus:border-royal-600"
                          />
                        </div>
                      </div>
                    )}

                    <Button type="submit" fullWidth size="lg" loading={submitting}>
                      Register {role === "franchisor" ? "Franchisor" : "Franchisee"} Account
                    </Button>
                  </form>
                )}
              </div>
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
