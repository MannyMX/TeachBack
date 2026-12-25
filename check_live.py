"""Optional live teaching check. No credentials are saved."""
import argparse
import getpass
import os
import sys
from urllib.error import HTTPError
import app
import sarvam

SCRIPTS = {"Hindi": "ऀॿ", "Bengali": "ঀ৿", "Tamil": "஀௿", "Telugu": "ఀ౿",
           "Marathi": "ऀॿ", "Gujarati": "઀૿", "Kannada": "ಀ೿", "Malayalam": "ഀൿ",
           "Punjabi": "਀੿", "Odia": "଀୿"}


def main():
    parser = argparse.ArgumentParser(description="Use Sarvam credits for a short live lesson.")
    parser.add_argument("--all", action="store_true", help="Try all ten Indian languages.")
    args = parser.parse_args()
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    key = (os.getenv("SARVAM_API_KEY") or getpass.getpass("Sarvam key (hidden): ")).strip()
    if not key:
        raise SystemExit("No key supplied.")
    failures = []
    for language in (SCRIPTS if args.all else ["Hindi"]):
        print("\nTesting", language, flush=True)
        try:
            data = {"language": language, "topic": "How plants make food by photosynthesis",
                    "turns": [], "review": False}
            first = app.lesson(data, key)["text"]
            data["turns"] = [first, "Plants use sunlight to turn water and carbon dioxide into sugars."]
            follow = app.lesson(data, key)
            data["turns"].append(follow["text"])
            data.update(review=True)
            report = app.lesson(data, key)["text"]
            lo, hi = SCRIPTS[language]
            for text in (first, follow["text"], report):
                print(text, flush=True)
                if not any(lo <= char <= hi for char in text):
                    failures.append(language + " (check script)")
            if "warning" in follow:
                failures.append(language + " (Prism unavailable)")
        except HTTPError as err:
            failures.append(language + " HTTP " + str(err.code))
            if err.code in (401, 402, 403, 429):
                break
        except OSError:
            raise SystemExit("Cannot connect to Sarvam. Check your network.")
        except (ValueError, RuntimeError, TypeError, KeyError, IndexError):
            failures.append(language + " (unexpected reply)")
    if failures:
        raise SystemExit("Check: " + ", ".join(sorted(set(failures))))
    print("Responses received. Inspect language quality manually. Voice and uploads are separate checks.")


if __name__ == "__main__":
    main()
