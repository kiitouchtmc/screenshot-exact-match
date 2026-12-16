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
- All business reads/writes go through server functions in `src/lib/dojo.functions.ts` → `src/lib/dojo.server.ts` to the owner's external Supabase project, using tables `negocios`, `miembros`, `registros`, `eventos` and `recompensas_y_alertas`. The browser never queries tables and there is no local/demo fallback. Why: the owner requires that project exclusively, and access is proven per call (student pass UUID/short code, owner PIN token, master-key token).
- Owner/admin sessions are HMAC-signed tokens (`SESSION_SECRET`) kept in sessionStorage and passed to every server function; never trust client state for access. Master key lives in the `ADMIN_MASTER_KEY` secret.
- Every owner action must filter by the token's `local_id`; the student update whitelists its editable fields. Why: one local must never touch another's rows.
- Business rules (plan status, stamps, cycle reset, payment, streaks) are pure functions in `src/lib/reglas.ts`, tested in `src/test/reglas.test.ts`; server code calls them rather than re-deriving. Dates are `YYYY-MM-DD` strings in America/Santiago.
- Server functions return `Res` unions (`{ok:true,...}` | `{ok:false,error,sesion?}`) instead of throwing, so the UI can show the message and log out on expired sessions.
- `/pase`, `/recepcion` and `/admin-master` must not link to each other, except admin → recepción. UI copy is Spanish.
- Store configurable stamp days as `dias_sellos_tipo` and JSON text `dias_sellos_detalle` on the existing business row; enforce exact weekdays in the shared stamp rules, but display text-only custom rules for manual verification. Why: one weekly stamp must respect the creator's schedule without guessing prose.
- `bienvenida_activa` and `modulo_combates` are the canonical module switches; preserve legacy switches for compatibility and mirror them on saves. Why: old records and clients keep working while all views honor the current configuration.
- External schema scripts live under `sql/` and must never be applied to the attached Cloud database. Why: the owner explicitly confirmed `negocios` and `miembros` in their external project.
