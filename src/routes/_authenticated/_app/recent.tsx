import { createFileRoute } from "@tanstack/react-router";
import { Clock } from "lucide-react";
import { PageHeader } from "@/components/vault/PageHeader";
import { FileBrowser } from "@/components/vault/FileBrowser";

export const Route = createFileRoute("/_authenticated/_app/recent")({
  head: () => ({ meta: [
    { title: "Recent Files – Onkar Yadav" },
    { name: "description", content: "Files you opened recently." },
    { property: "og:title", content: "Recent Files – Onkar Yadav" },
    { property: "og:description", content: "Files you opened recently." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: () => (
    <>
      <PageHeader title="Recent Files" description="Files you've opened, most recent first." />
      <FileBrowser scope="recent" empty={{ icon: Clock, title: "Nothing opened yet", description: "Files you preview will appear here for quick access." }} />
    </>
  ),
});
