import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ShieldCheck, Lock, Cloud } from "lucide-react";
import heroImg from "@/assets/vault-hero.jpg";
import { Logo } from "./Logo";

export function AuthLayout({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="grid min-h-screen bg-background lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-sidebar lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div className="absolute inset-0 bg-gradient-hero opacity-80" />
        <Link to="/" className="relative z-10">
          <Logo tone="sidebar" />
        </Link>
        <div className="relative z-10 mx-auto w-full max-w-md">
          <img src={heroImg} alt="" className="mx-auto w-80 animate-float rounded-[2rem] shadow-lift" />
          <h2 className="mt-10 text-3xl font-semibold text-sidebar-foreground">
            Your Personal Space.
            <br />
            <span className="text-sidebar-primary">Your Files. Your Control.</span>
          </h2>
          <ul className="mt-6 space-y-3 text-sm text-sidebar-muted">
            <li className="flex items-center gap-3"><Lock className="size-4 text-sidebar-primary" /> Private storage — only you can open your files</li>
            <li className="flex items-center gap-3"><Cloud className="size-4 text-sidebar-primary" /> Files stay safe after logout, refresh and restarts</li>
            <li className="flex items-center gap-3"><ShieldCheck className="size-4 text-sidebar-primary" /> Every action checked against your account</li>
          </ul>
        </div>
        <p className="relative z-10 font-mono text-xs text-sidebar-muted">© {new Date().getFullYear()} Omkr_Jadhav_007</p>
      </aside>
      <main className="flex items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-sm animate-rise">
          <Link to="/" className="mb-10 inline-flex lg:hidden">
            <Logo />
          </Link>
          <h1 className="text-2xl font-semibold text-foreground">{title}</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">{subtitle}</p>
          <div className="mt-8">{children}</div>
        </div>
      </main>
    </div>
  );
}

export function GoogleIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>
  );
}
