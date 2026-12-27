# Secret scan (Gitleaks)

`.github/workflows/secret-scan.yml` runs [Gitleaks](https://github.com/gitleaks/gitleaks) (MIT) with `.gitleaks.toml`.

- **Pull requests and pushes** check only their own new commits. An old finding never fails new work.
- **Mondays and on demand** (Actions > Secret scan > Run workflow) it reads the whole history and only reports.
- Results show in the run's summary with file, line and commit. Values are always hidden.

Whole history checked on 28 Dec 2026 at `a4065414` (2,463 commits): no real keys or passwords.
The only hits were lesson and question identifiers such as `"stable_key": "n1-01-prime-factorisation"`.
`.gitleaks.toml` ignores those lowercase slugs for the generic rule only. Every provider rule (OpenAI, Google, Supabase JWTs, private keys and so on) is unchanged.

## If it fails

1. A real key: revoke or rotate it at the provider first. Deleting the line is not enough, because the key stays in the history of a public repo.
2. Not a secret: add a `gitleaks:allow` comment on that line, or add the fingerprint from the run to `.gitleaksignore`.

## Optional: check before every commit on your own machine

```bash
brew install gitleaks
printf '#!/bin/sh\nexec gitleaks git --pre-commit --staged --config .gitleaks.toml --redact --no-banner\n' > .git/hooks/pre-commit
chmod +x .git/hooks/pre-commit
```
