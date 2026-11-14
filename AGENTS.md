<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- Backend is Lovable Cloud (auth, Postgres, private `vault` storage bucket); the original brief's MongoDB/Express/Replit stack is intentionally replaced — don't reintroduce it.
- Files live in the private `vault` bucket under `<user_id>/…`; never make the bucket public — previews/downloads use short-lived signed URLs.
- Upload rules (allowed extensions, 50 MB cap) are enforced in three places that must stay in sync: `src/lib/file-types.ts`, `public.allowed_extension()`/`validate_file()` in the DB, and the storage insert policy.
- Activity log rows for uploads/renames/moves/trash/restore/folder changes are written by DB triggers; the client may only insert `download`/`open` activities.
- Storage stats come from the `get_vault_stats()` RPC; never compute dashboard totals from paginated client lists.
- AI calls run only in server functions (`src/lib/ai.functions.ts`) and require `profiles.ai_enabled`; document content is extracted in the browser and sent only on an explicit user action.
- Signed-in pages live under `src/routes/_authenticated/_app/` (shared shell with sidebar, upload and file-action providers).
