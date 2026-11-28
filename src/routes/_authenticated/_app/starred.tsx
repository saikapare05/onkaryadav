import { createFileRoute } from "@tanstack/react-router";
import { Star } from "lucide-react";
import { PageHeader } from "@/components/vault/PageHeader";
import { FileBrowser } from "@/components/vault/FileBrowser";

export const Route = createFileRoute("/_authenticated/_app/starred")({
  head: () => ({ meta: [
    { title: "Starred Files – Onkar Yadav" },
    { name: "description", content: "Your favorite documents." },
    { property: "og:title", content: "Starred Files – Onkar Yadav" },
    { property: "og:description", content: "Your favorite documents." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: () => (
    <>
      <PageHeader title="Starred Files" description="Your most important documents, pinned." />
      <FileBrowser scope="starred" empty={{ icon: Star, title: "No starred files", description: "Use the ⋮ menu on any file and choose “Add star”." }} />
    </>
  ),
});
