import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { Camera, KeyRound, Loader2, LogOut, Mail, Moon, Sparkles, Sun, HardDrive } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { formatBytes, getExtension } from "@/lib/file-types";
import { BUCKET, fetchStats, qk } from "@/lib/vault";
import { useTheme } from "@/hooks/use-theme";
import { useAuthUser, useAvatarUrl, useProfile } from "@/hooks/use-profile";
import { PageHeader } from "@/components/vault/PageHeader";
import { StorageBar } from "@/components/vault/StorageBar";

export const Route = createFileRoute("/_authenticated/_app/settings")({
  head: () => ({ meta: [
    { title: "Settings – Onkar Yadav" },
    { name: "description", content: "Profile, security, appearance and storage settings." },
    { property: "og:title", content: "Settings – Onkar Yadav" },
    { property: "og:description", content: "Manage your personal cloud vault settings." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: SettingsPage,
});

function Section({ title, description, icon, children }: { title: string; description: string; icon: ReactNode; children: ReactNode }) {
  return (
    <section className="grid gap-5 rounded-2xl border bg-card p-5 shadow-card sm:p-6 lg:grid-cols-[240px_1fr]">
      <div>
        <h2 className="flex items-center gap-2 text-base font-semibold"><span className="text-brand [&_svg]:size-4">{icon}</span>{title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

function SettingsPage() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { data: profile } = useProfile();
  const { data: user } = useAuthUser();
  const { data: avatar } = useAvatarUrl(profile?.avatar_path);
  const { data: stats } = useQuery({ queryKey: qk.stats, queryFn: fetchStats });
  const { theme, setTheme } = useTheme();
  const fileRef = useRef<HTMLInputElement>(null);

  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [current, setCurrent] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => { if (profile) setUsername(profile.username); }, [profile]);
  useEffect(() => { if (user?.email) setEmail(user.email); }, [user]);

  const hasPassword = user?.identities?.some((i) => i.provider === "email") ?? false;

  async function uploadAvatar(file: File) {
    if (!user) return;
    const ext = getExtension(file.name);
    if (!["png", "jpg", "jpeg", "webp", "gif"].includes(ext)) { toast.error("Choose a PNG, JPG, WEBP or GIF image"); return; }
    if (file.size > 5 * 1024 * 1024) { toast.error("Profile photos must be under 5 MB"); return; }
    setBusy("avatar");
    try {
      const path = `${user.id}/profile/avatar-${Date.now()}.${ext}`;
      const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type });
      if (error) throw error;
      const old = profile?.avatar_path;
      const { error: e2 } = await supabase.from("profiles").update({ avatar_path: path }).eq("id", user.id);
      if (e2) throw e2;
      if (old) await supabase.storage.from(BUCKET).remove([old]);
      qc.invalidateQueries({ queryKey: qk.profile });
      toast.success("Profile photo updated");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(null);
    }
  }

  async function saveUsername(e: FormEvent) {
    e.preventDefault();
    const v = username.trim();
    if (v.length < 2 || v.length > 40) { toast.error("Username must be 2–40 characters"); return; }
    setBusy("username");
    const { error } = await supabase.from("profiles").update({ username: v }).eq("id", user!.id);
    setBusy(null);
    if (error) { toast.error(error.message); return; }
    qc.invalidateQueries({ queryKey: qk.profile });
    toast.success("Username saved");
  }

  async function saveEmail(e: FormEvent) {
    e.preventDefault();
    if (email.trim() === user?.email) return;
    setBusy("email");
    const { error } = await supabase.auth.updateUser({ email: email.trim() }, { emailRedirectTo: `${window.location.origin}/settings` });
    setBusy(null);
    if (error) { toast.error(error.message); return; }
    toast.success("Check your inbox to confirm the new email address");
  }

  async function changePassword(e: FormEvent) {
    e.preventDefault();
    if (pw.length < 8) { toast.error("New password must be at least 8 characters"); return; }
    if (pw !== pw2) { toast.error("Passwords don't match"); return; }
    setBusy("password");
    const { error } = await supabase.auth.updateUser({ password: pw, current_password: current } as { password: string });
    setBusy(null);
    if (error) { toast.error(error.message); return; }
    setCurrent(""); setPw(""); setPw2("");
    toast.success("Password changed");
  }

  async function sendReset() {
    if (!user?.email) return;
    setBusy("reset");
    const { error } = await supabase.auth.resetPasswordForEmail(user.email, { redirectTo: `${window.location.origin}/reset-password` });
    setBusy(null);
    if (error) { toast.error(error.message); return; }
    toast.success(`Reset link sent to ${user.email}`);
  }

  async function toggleAi(v: boolean) {
    const { error } = await supabase.from("profiles").update({ ai_enabled: v }).eq("id", user!.id);
    if (error) { toast.error(error.message); return; }
    qc.invalidateQueries({ queryKey: qk.profile });
    toast.success(v ? "AI features turned on" : "AI features turned off");
  }

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  const initials = (profile?.username || user?.email || "?").slice(0, 2).toUpperCase();
  const pct = stats && stats.storage_limit ? (stats.used_bytes / stats.storage_limit) * 100 : 0;

  return (
    <div className="space-y-5">
      <PageHeader title="Settings" description="Manage your Onkar Yadav account, security and preferences." />

      <Section title="Profile" description="How you appear in your vault." icon={<Camera />}>
        <div className="flex items-center gap-4">
          <Avatar className="size-20 border-2 border-card shadow-card">
            {avatar && <AvatarImage src={avatar} alt="Profile photo" />}
            <AvatarFallback className="bg-accent text-lg font-semibold text-accent-foreground">{initials}</AvatarFallback>
          </Avatar>
          <div>
            <Button variant="outline" onClick={() => fileRef.current?.click()} disabled={busy === "avatar"}>
              {busy === "avatar" ? <Loader2 className="animate-spin" /> : <Camera />} Change photo
            </Button>
            <p className="mt-1.5 text-xs text-muted-foreground">PNG, JPG, WEBP or GIF · up to 5 MB</p>
            <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadAvatar(f); e.target.value = ""; }} />
          </div>
        </div>
        <form onSubmit={saveUsername} className="mt-6 flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="grid flex-1 gap-1.5">
            <Label htmlFor="username">Username</Label>
            <Input id="username" value={username} onChange={(e) => setUsername(e.target.value)} maxLength={40} />
          </div>
          <Button type="submit" disabled={busy === "username" || username.trim() === profile?.username}>{busy === "username" && <Loader2 className="animate-spin" />} Save</Button>
        </form>
        <dl className="mt-6 grid gap-3 rounded-xl bg-muted/50 p-4 text-sm sm:grid-cols-2">
          <div><dt className="text-xs text-muted-foreground">Member since</dt><dd className="font-medium">{user?.created_at ? format(new Date(user.created_at), "d MMMM yyyy") : "—"}</dd></div>
          <div><dt className="text-xs text-muted-foreground">Sign-in method</dt><dd className="font-medium capitalize">{user?.identities?.map((i) => i.provider).join(", ") || "email"}</dd></div>
        </dl>
      </Section>

      <Section title="Email" description="Used for sign-in and password resets." icon={<Mail />}>
        <form onSubmit={saveEmail} className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="grid flex-1 gap-1.5">
            <Label htmlFor="email">Email address</Label>
            <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <Button type="submit" disabled={busy === "email" || email.trim() === user?.email}>{busy === "email" && <Loader2 className="animate-spin" />} Update email</Button>
        </form>
        <p className="mt-2 text-xs text-muted-foreground">We'll send a confirmation link to the new address before it changes.</p>
      </Section>

      <Section title="Security" description="Keep your vault locked down." icon={<KeyRound />}>
        {hasPassword ? (
          <form onSubmit={changePassword} className="grid gap-3 sm:max-w-md">
            <div className="grid gap-1.5"><Label htmlFor="cur">Current password</Label><Input id="cur" type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" required /></div>
            <div className="grid gap-1.5"><Label htmlFor="new">New password</Label><Input id="new" type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" minLength={8} required /></div>
            <div className="grid gap-1.5"><Label htmlFor="new2">Confirm new password</Label><Input id="new2" type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" minLength={8} required /></div>
            <Button type="submit" className="w-fit" disabled={busy === "password"}>{busy === "password" && <Loader2 className="animate-spin" />} Change password</Button>
          </form>
        ) : (
          <p className="text-sm text-muted-foreground">You sign in with {user?.identities?.[0]?.provider ?? "a connected account"}. Send yourself a reset link to add a password.</p>
        )}
        <div className="mt-6 flex flex-wrap gap-2 border-t pt-5">
          <Button variant="outline" onClick={sendReset} disabled={busy === "reset"}>{busy === "reset" && <Loader2 className="animate-spin" />} Email me a reset link</Button>
          <Button variant="outline" className="text-destructive hover:text-destructive" onClick={signOut}><LogOut /> Log out</Button>
        </div>
      </Section>

      <Section title="Appearance" description="Your choice is remembered on this device." icon={theme === "dark" ? <Moon /> : <Sun />}>
        <div className="grid max-w-md grid-cols-2 gap-3">
          {(["light", "dark"] as const).map((t) => (
            <button key={t} onClick={() => setTheme(t)} className={cn("rounded-xl border-2 p-3 text-left transition-colors", theme === t ? "border-brand" : "border-border hover:border-brand/40")}>
              <div className={cn("mb-3 h-16 rounded-lg border", t === "dark" ? "bg-sidebar" : "bg-surface")}>
                <div className={cn("m-2 h-2 w-10 rounded-full", t === "dark" ? "bg-sidebar-primary" : "bg-primary")} />
                <div className={cn("mx-2 h-2 w-16 rounded-full", t === "dark" ? "bg-sidebar-accent" : "bg-border")} />
              </div>
              <span className="flex items-center gap-2 text-sm font-medium capitalize">{t === "dark" ? <Moon className="size-4" /> : <Sun className="size-4" />} {t} mode</span>
            </button>
          ))}
        </div>
      </Section>

      <Section title="Storage" description="Calculated from the files in your vault." icon={<HardDrive />}>
        {stats && (
          <>
            <StorageBar used={stats.used_bytes} limit={stats.storage_limit} />
            <dl className="mt-5 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
              <Stat label="Files" value={stats.total_files.toLocaleString()} />
              <Stat label="Used" value={formatBytes(stats.used_bytes)} />
              <Stat label="Usage" value={`${pct < 0.1 && pct > 0 ? "<0.1" : pct.toFixed(1)}%`} />
              <Stat label="Limit" value={formatBytes(stats.storage_limit, 0)} />
            </dl>
            <p className="mt-3 text-xs text-muted-foreground">Max 50 MB per file. Files in Trash ({formatBytes(stats.trash_bytes)}) still count until you empty it.</p>
          </>
        )}
      </Section>

      <Section title="AI & privacy" description="Optional smart features." icon={<Sparkles />}>
        <div className="flex items-start justify-between gap-4 rounded-xl border p-4">
          <div>
            <p className="text-sm font-semibold">Enable AI features</p>
            <p className="mt-1 text-xs text-muted-foreground">When on, you can ask AI to summarize a document you pick, search with plain words, and suggest folders. Nothing is sent automatically.</p>
          </div>
          <Switch checked={!!profile?.ai_enabled} onCheckedChange={toggleAi} aria-label="Enable AI features" />
        </div>
      </Section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-muted/50 p-3">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 font-display text-lg font-semibold">{value}</dd>
    </div>
  );
}
