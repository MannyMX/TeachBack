"""WSGI classroom. Vercel uses shared limits, single-worker hosts use memory."""
from collections import deque
from http import HTTPStatus
import json
import os
import secrets
import threading
import time
from urllib.error import HTTPError

import app
import sarvam
from shared_limits import SharedLimits, StoreUnavailable

PUBLIC = app.UPLOADS | {"/lesson", "/exam", "/path", "/discover", "/listen", "/translate"}


class Limits:
    """Rolling limits per worker. Session IDs expire after two hours."""
    def __init__(self):
        self.lock = threading.Lock()
        self.sessions = {}
        self.actions = deque()
        self.documents = deque()

    def issue(self):
        with self.lock:
            now = time.monotonic()
            while self.sessions:
                oldest = next(iter(self.sessions))
                if len(self.sessions) < 2000 and self.sessions[oldest][0] > now:
                    break
                del self.sessions[oldest]
            token = secrets.token_urlsafe(24)
            self.sessions[token] = (now + 7200, deque(), deque())
            return token

    def reserve(self, token, path):
        with self.lock:
            now = time.monotonic()
            session = self.sessions.get(token)
            if not session or session[0] <= now:
                return 403, "Demo session expired. Save any work and refresh the page."
            checks = [(session[1], 15, 60), (self.actions, 300, 3600)]
            if path == "/notes":
                checks.extend([(session[2], 2, 3600), (self.documents, 10, 3600)])
            for queue, limit, window in checks:
                while queue and queue[0] <= now - window:
                    queue.popleft()
                if len(queue) >= limit:
                    seconds = int(queue[0] + window - now) + 1
                    return 429, f"Demo usage limit reached. Try again in {seconds} seconds."
            for queue, _, _ in checks:
                queue.append(now)
            return None


limits = Limits()
slots = threading.BoundedSemaphore(4)


def route(env):
    path, method = env["PATH_INFO"], env["REQUEST_METHOD"]
    key = os.getenv("SARVAM_API_KEY", "").strip()
    host = os.getenv("RENDER_EXTERNAL_HOSTNAME", "").strip().lower()
    store, upload_mb = limits, 5
    if env.get("teachback.vercel"):
        store, upload_mb = SharedLimits(), 4
        host = (os.getenv("TEACHBACK_HOST") or os.getenv("VERCEL_PROJECT_PRODUCTION_URL", "")
                if os.getenv("VERCEL_ENV") == "production" else os.getenv("VERCEL_URL", ""))
        host = host.strip().lower()
        if not store.ready or not host or not key:
            return 503, {"error": "Classroom configuration incomplete."}
        if env.get("HTTP_HOST", "").lower() != host:
            return 403, {"error": "Open TeachBack at its public HTTPS address."}
    if method in ("GET", "HEAD"):
        if path == "/healthz":
            if env.get("teachback.vercel") and store.command("PING") != "PONG":
                raise StoreUnavailable
            return (200, {"ok": True}) if key and host else (503, {"ok": False})
        if path in app.FILES:
            name, mime = app.FILES[path]
            return 200, (app.ROOT / name).read_bytes(), mime
        if path == "/config" and key and host:
            return 200, {"languages": sarvam.LANGUAGES, "voice": False, "planner": False,
                         "hosted": True, "session": store.issue(), "uploadMB": upload_mb}
        return 404, {"error": "Unavailable."}
    if method != "POST" or path not in PUBLIC:
        return 404, {"error": "Unavailable."}
    if not key or not host:
        return 503, {"error": "Demo configuration incomplete."}
    if env.get("HTTP_HOST", "").lower() != host or env.get("HTTP_ORIGIN") != "https://" + host:
        return 403, {"error": "Open TeachBack at its public HTTPS address."}
    try:
        size = int(env.get("CONTENT_LENGTH") or 0)
    except ValueError:
        size = 0
    if not 0 < size <= (upload_mb * 1_000_000 if path in app.UPLOADS else 360_000):
        return 413, {"error": f"Missing or oversized request. Uploads allow up to {upload_mb} MB."}
    if not slots.acquire(blocking=False):
        return 503, {"error": "Classroom busy. Try again shortly."}
    try:
        blocked = store.reserve(env.get("HTTP_X_TEACHBACK_SESSION"), path)
        if blocked:
            return blocked[0], {"error": blocked[1]}
        raw = env["wsgi.input"].read(size)
        if len(raw) != size:
            return 400, {"error": "Incomplete request."}
        mime = env.get("CONTENT_TYPE", "").partition(";")[0].strip().lower()
        return 200, app.process(path, raw, mime, env.get("HTTP_X_LANGUAGE"), key)
    finally:
        slots.release()


def application(environ, start_response):
    mime = "application/json"
    try:
        status, body, *types = route(environ)
        if types:
            mime = types[0]
    except StoreUnavailable:
        status, body = 503, {"error": "Session storage unavailable. Please retry shortly."}
    except sarvam.Invalid as exc:
        status, body = 400, {"error": str(exc)}
    except sarvam.ReplyError as exc:
        status, body = 502, {"error": str(exc)}
    except HTTPError as exc:
        exc.close()
        status, body = 502, {"error": f"Sarvam returned HTTP {exc.code}. Please contact the demo owner."}
    except (ValueError, KeyError, TypeError, IndexError):
        status, body = 400, {"error": "Check your input and try again."}
    except Exception as exc:
        print("Demo request failed", type(exc).__name__, flush=True)
        status, body = 502, {"error": "This operation is unavailable. Please try again later."}
    data = body if isinstance(body, bytes) else json.dumps(body).encode()
    start_response(f"{status} {HTTPStatus(status).phrase}", [
        ("Content-Type", mime), ("Content-Length", str(len(data))),
        ("Cache-Control", "no-store"), ("X-Frame-Options", "DENY"),
        ("X-Content-Type-Options", "nosniff"), ("Referrer-Policy", "no-referrer"),
        ("Content-Security-Policy", "default-src 'self'; media-src 'self' data: blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"),
    ])
    return [] if environ["REQUEST_METHOD"] == "HEAD" else [data]
