import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { z } from "zod";
import { Loader2, MailCheck, Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import "@lovable.dev/cloud-auth-js/styles.css";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthLayout, GoogleIcon } from "@/components/vault/AuthLayout";

const searchSchema = z.object({
  mode: z.enum(["signin", "signup"]).optional(),
  redirect: z.string().optional(),
});

export const Route = createFileRoute("/auth")({
  validateSearch: searchSchema,
  head: () => ({
    meta: [
      { title: "Sign in – Omkr_Jadhav_007 Personal Cloud Vault" },
      { name: "description", content: "Sign in or create your Omkr_Jadhav_007 account to access your private files." },
      { property: "og:title", content: "Sign in – Omkr_Jadhav_007" },
      { property: "og:description", content: "Access your private personal cloud vault." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function safeRedirect(r?: string) {
  if (!r) return "/dashboard";
  try {
    const u = new URL(r, window.location.origin);
    if (u.origin !== window.location.origin || u.pathname.startsWith("/auth")) return "/dashboard";
    return u.pathname + u.search;
  } catch {
    return "/dashboard";
  }
}

function AuthPage() {
  const { mode = "signin", redirect } = Route.useSearch();
  const navigate = useNavigate();
  const isSignup = mode === "signup";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: safeRedirect(redirect), replace: true });
    });
    const { data } = supabase.auth.onAuthStateChange((e, s) => {
      if (e === "SIGNED_IN" && s) navigate({ to: safeRedirect(redirect), replace: true });
    });
    return () => data.subscription.unsubscribe();
  }, [navigate, redirect]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (isSignup && username.trim().length < 2) { toast.error("Username must be at least 2 characters"); return; }
    if (password.length < 8) { toast.error("Password must be at least 8 characters"); return; }
    setBusy(true);
    try {
      if (isSignup) {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: window.location.origin + "/dashboard", data: { username: username.trim() } },
        });
        if (error) throw error;
        if (!data.session) setSentTo(email.trim());
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Something went wrong";
      toast.error(msg === "Invalid login credentials" ? "Email or password is incorrect" : msg);
    } finally {
      setBusy(false);
    }
  }

  async function social(provider: "google" | "lovable") {
    const result = await lovable.auth.signInWithOAuth(provider, { redirect_uri: window.location.origin + "/auth" });
    if (result.error) toast.error(result.error.message ?? "Sign-in failed");
  }

  if (sentTo) {
    return (
      <AuthLayout title="Check your email" subtitle="One last step to open your vault.">
        <div className="rounded-2xl border bg-card p-6 text-center shadow-card">
          <MailCheck className="mx-auto size-10 text-brand" />
          <p className="mt-4 text-sm text-muted-foreground">
            We sent a confirmation link to <span className="font-semibold text-foreground">{sentTo}</span>. Click it to activate your account.
          </p>
          <Button variant="outline" className="mt-6 w-full" onClick={() => { setSentTo(null); navigate({ to: "/auth", search: { mode: "signin" } }); }}>
            Back to sign in
          </Button>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title={isSignup ? "Create your vault" : "Welcome back"}
      subtitle={isSignup ? "Set up your private space in under a minute." : "Sign in to Omkr_Jadhav_007 to reach your files."}
    >
      <div className="grid gap-2.5">
        <Button type="button" variant="outline" className="h-11 w-full bg-card" onClick={() => social("google")}>
          <GoogleIcon /> Continue with Google
        </Button>
        <button type="button" className="lovable-auth-button" onClick={() => social("lovable")}>
          Continue with Lovable
        </button>
      </div>

      <div className="my-6 flex items-center gap-3 text-xs uppercase tracking-wider text-muted-foreground">
        <span className="h-px flex-1 bg-border" /> or with email <span className="h-px flex-1 bg-border" />
      </div>

      <form onSubmit={onSubmit} className="grid gap-4">
        {isSignup && (
          <div className="grid gap-1.5">
            <Label htmlFor="username">Username</Label>
            <Input id="username" className="h-11" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" required />
          </div>
        )}
        <div className="grid gap-1.5">
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" className="h-11" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
        </div>
        <div className="grid gap-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Password</Label>
            {!isSignup && (
              <Link to="/forgot-password" className="text-xs font-medium text-brand hover:underline">
                Forgot password?
              </Link>
            )}
          </div>
          <div className="relative">
            <Input
              id="password"
              type={showPw ? "text" : "password"}
              className="h-11 pr-10"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={isSignup ? "new-password" : "current-password"}
              required
              minLength={8}
            />
            <button type="button" onClick={() => setShowPw((s) => !s)} className="absolute inset-y-0 right-0 grid w-10 place-items-center text-muted-foreground hover:text-foreground" aria-label={showPw ? "Hide password" : "Show password"}>
              {showPw ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
          {isSignup && <p className="text-xs text-muted-foreground">At least 8 characters.</p>}
        </div>
        <Button type="submit" variant="brand" size="xl" className="mt-2 w-full" disabled={busy}>
          {busy && <Loader2 className="animate-spin" />}
          {isSignup ? "Create account" : "Sign in"}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        {isSignup ? "Already have an account?" : "New here?"}{" "}
        <Link to="/auth" search={{ mode: isSignup ? "signin" : "signup", redirect }} className="font-semibold text-brand hover:underline">
          {isSignup ? "Sign in" : "Create an account"}
        </Link>
      </p>
    </AuthLayout>
  );
}
