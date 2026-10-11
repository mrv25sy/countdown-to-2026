<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Keep the year tracker on the index route and calculate progress client-side after hydration from UTC year boundaries; this avoids hydration mismatches and keeps the countdown consistent across time zones.
- Define tracker presentation tokens and shared styles in src/styles.css; this keeps the single-screen experience visually consistent.
