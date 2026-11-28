import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Eye, FolderTree, Lock, Search, Sparkles, UploadCloud } from "lucide-react";
import heroImg from "@/assets/vault-hero.jpg";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/vault/Logo";
import { useSession } from "@/hooks/use-session";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Onkar Yadav – Personal Cloud Vault" },
      { name: "description", content: "A simple, secure personal cloud vault by Onkar Yadav, BCA Student. Upload, organize, preview and download your documents from anywhere." },
      { property: "og:title", content: "Onkar Yadav – Personal Cloud Vault" },
      { property: "og:description", content: "A simple, secure place for your files by Onkar Yadav, BCA Student." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

const FEATURES = [
  { icon: UploadCloud, title: "Drag, drop, done", text: "Upload many files at once — up to 50 MB each, with live progress." },
  { icon: FolderTree, title: "Organized your way", text: "Folders, subfolders, stars and a Trash that lets you undo." },
  { icon: Eye, title: "Preview anything", text: "Read PDFs, photos, Word docs and spreadsheets right in your browser." },
  { icon: Search, title: "Find it instantly", text: "Search by name, type or folder, then sort and filter in a click." },
  { icon: Lock, title: "Private by design", text: "Files are stored privately. Only you can open or download them." },
  { icon: Sparkles, title: "Optional AI help", text: "Summaries, smart search and folder suggestions — only when you ask." },
];

function Landing() {
  const { session, loading } = useSession();
  return (
    <div className="min-h-screen bg-background">
      <div className="absolute inset-x-0 top-0 h-[720px] bg-gradient-hero" />
      <header className="relative z-10 mx-auto flex h-20 max-w-6xl items-center justify-between px-5">
        <Logo />
        <div className="flex items-center gap-2">
          {!loading && (session ? (
            <Button asChild variant="brand"><Link to="/dashboard">Open my vault <ArrowRight /></Link></Button>
          ) : (
            <>
              <Button asChild variant="ghost"><Link to="/auth">Sign in</Link></Button>
              <Button asChild variant="brand"><Link to="/auth" search={{ mode: "signup" }}>Get started</Link></Button>
            </>
          ))}
        </div>
      </header>

      <main className="relative z-10">
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-20 pt-10 lg:grid-cols-[1.1fr_1fr] lg:pt-16">
          <div className="animate-rise">
            <span className="inline-flex items-center gap-2 rounded-full border bg-card/70 px-3 py-1 font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground backdrop-blur">
              <span className="size-1.5 rounded-full bg-brand" /> BCA Student · Personal Cloud Vault
            </span>
            <h1 className="mt-6 text-4xl font-semibold leading-[1.05] sm:text-5xl lg:text-[3.5rem]">
              Your files, organized.
              <br />
              <span className="text-gradient-brand">Secure and always with you.</span>
            </h1>
            <p className="mt-6 max-w-lg text-lg text-muted-foreground">
              Onkar Yadav’s personal cloud vault keeps certificates, photos, resumes and project files safe, organized and accessible from any device.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild variant="brand" size="xl">
                {session ? (
                  <Link to="/dashboard">Go to dashboard <ArrowRight /></Link>
                ) : (
                  <Link to="/auth" search={{ mode: "signup" }}>Create your vault <ArrowRight /></Link>
                )}
              </Button>
              {!session && <Button asChild variant="outline" size="xl" className="bg-card"><Link to="/auth">I have an account</Link></Button>}
            </div>
          </div>
          <div className="relative mx-auto w-full max-w-md">
            <div className="absolute -inset-6 rounded-[3rem] bg-gradient-brand opacity-20 blur-3xl" />
            <img src={heroImg} alt="A secure vault surrounded by documents and photos" width={1280} height={1280} className="relative animate-float rounded-[2.5rem] border shadow-lift" />
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 pb-24">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <div key={f.title} className="rounded-2xl border bg-card p-6 shadow-card transition-all hover:-translate-y-0.5 hover:shadow-lift">
                <span className="grid size-11 place-items-center rounded-xl bg-accent text-accent-foreground"><f.icon className="size-5" /></span>
                <h3 className="mt-4 text-base font-semibold">{f.title}</h3>
                <p className="mt-1.5 text-sm text-muted-foreground">{f.text}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-5 text-xs text-muted-foreground sm:flex-row">
          <Logo compact />
          <p className="font-mono">© {new Date().getFullYear()} Onkar Yadav · BCA Student</p>
        </div>
      </footer>
    </div>
  );
}
