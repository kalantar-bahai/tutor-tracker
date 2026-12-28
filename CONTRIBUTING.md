# Contributing

## Setup

Once per clone, enable the commit vetting hooks:

```sh
brew install gitleaks pre-commit && pre-commit install --allow-missing-config
cd web && npm install   # the eslint hook uses web/'s eslint
```

Running the app: [README.md](README.md).

## Changes

- Every change goes through a branch and a pull request that links an issue. Never commit to `main`.
- Commit subjects are `area: what changed`, with a body saying why.
- No credentials or personal data (names, emails, phones, addresses, SRP identifiers) in code,
  tests, commits, issues or pull requests. Use obviously made-up values.
- No real place names (cluster, locality, neighborhood) in any repository text: files, commits, issues,
  pull requests and comments (owner's Q299). Use placeholders such as "Locality A" or "Nucleus B".
- The pre-commit hooks (`.pre-commit-config.yaml`) and CI (`.github/workflows/vetting.yml`) catch
  secrets (gitleaks) and emails, phone numbers, uuids and real place names (`bin/check_pii.py`), in
  added lines and commit messages. The place names come from a list never committed:
  `~/.config/kalantar-bahai/place-names.txt` locally (one per line), the `PLACE_NAMES` secret in CI.
  `bin/check_pii.py --tree` checks every tracked file, `--stdin` an issue's or pull request's text.
  The checks do not catch people's names or addresses, so read your diff. Never bypass the hooks.
  For a false positive, mark the line `pii-allow`.
- The hooks and CI also lint `web/` with eslint. CI (`.github/workflows/web.yml`) runs lint, typecheck,
  tests and build on every pull request.
- No user-visible text in code: add it to `web/messages/en.json` and use next-intl.
- cluster-notebook is called only from the server, through `web/src/lib/clusterNotebook/`. Register
  each GraphQL document with `gql()` so the schema test checks it. Authorize by Clerk user id, never by email.
- Made-up data lives only in `web/src/lib/clusterNotebook/madeUp.ts`, with every id starting `made-up-`:
  the build check looks for that. Never loosen `web/src/lib/madeUpSwitch.ts`; it also bypasses sign-in.
