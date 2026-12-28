"""Print a new VAPID key pair for study reminders. Keep the private key secret; never commit it.

    uv run --project services/learning_api python services/learning_api/scripts/generate_vapid_keys.py

Put the three lines in the API's environment (Render: Environment, "sync: false" values). Changing the
pair later means every browser has to allow reminders again, so make it once per environment.
"""

from __future__ import annotations

from learning_api.web_push import generate_vapid_keys


def main() -> int:
    public, private = generate_vapid_keys()
    print(f"ASEAN_ACADEMY_VAPID_PUBLIC_KEY={public}")
    print(f"ASEAN_ACADEMY_VAPID_PRIVATE_KEY={private}")
    print("ASEAN_ACADEMY_VAPID_SUBJECT=mailto:<a monitored founder address>")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
