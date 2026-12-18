# Contributing

## Setup

Once per clone, enable the commit vetting hooks:

```sh
brew install gitleaks pre-commit && pre-commit install --allow-missing-config
```

## Changes

- Every change goes through a branch and a pull request that links an issue. Never commit to `main`.
- Commit subjects are `area: what changed`, with a body saying why.
- No credentials or personal data (names, emails, phones, addresses, SRP identifiers) in code,
  tests, commits, issues or pull requests. Use obviously made-up values.
- The pre-commit hooks (`.pre-commit-config.yaml`) and CI (`.github/workflows/vetting.yml`) catch
  secrets (gitleaks) and emails, phone numbers and uuids (`bin/check_pii.py`), in added lines and
  commit messages. They do not catch names or addresses, so read your diff. Never bypass the hooks.
  For a false positive, mark the line `pii-allow`.
