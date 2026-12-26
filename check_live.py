"""Optional live teaching check. No credentials are saved."""
import argparse
import sys
from urllib.error import HTTPError
import app
import sarvam

SCRIPTS = {"Hindi": "ऀॿ", "Bengali": "ঀ৿", "Tamil": "஀௿", "Telugu": "ఀ౿",
           "Marathi": "ऀॿ", "Gujarati": "઀૿", "Kannada": "ಀ೿", "Malayalam": "ഀൿ",
           "Punjabi": "਀੿", "Odia": "଀୿"}


def main():
    parser = argparse.ArgumentParser(description="Use Sarvam credits for a short live lesson.")
    scope = parser.add_mutually_exclusive_group()
    scope.add_argument("--all", action="store_true", help="Try all ten Indian languages.")
    scope.add_argument("--meet", action="store_true", help="Test only the default Hinglish opening question.")
    scope.add_argument("--discover", action="store_true", help="Test free-form AI topic discovery.")
    parser.add_argument("--prompt-key", action="store_true", help="Ignore SARVAM_API_KEY for this run.")
    args = parser.parse_args()
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    key = sarvam.read_key(args.prompt_key)
    failures = []
    for language in (SCRIPTS if args.all else ["Hinglish" if args.meet else "English" if args.discover else "Hindi"]):
        print("\nTesting", language, flush=True)
        try:
            if args.discover:
                result = app.operate("/discover", {"language": language,
                                     "query": "Why does an airplane stay in the air?", "notes": ""}, key)
                print("Recognized subject:", result["subject"])
                for item in result["topics"]:
                    print("-", item["topic"], "|", item["why"])
                return
            data = {"language": language, "topic": "How plants make food by photosynthesis",
                    "turns": [], "review": False}
            if args.meet:
                data.update(topic="Mealy vs Moore machines", notes="")
                print("Kabir:", app.lesson(data, key)["text"])
                return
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
        except sarvam.ReplyError as err:
            failures.append(language + " " + str(err))
        except HTTPError as err:
            failures.append(language + " " + sarvam.http_problem(err))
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
