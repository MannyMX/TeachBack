"""Single Vercel WSGI function. Only public classroom endpoints are routed here."""
from urllib.parse import parse_qs

from hosted import PUBLIC, application

ROUTES = PUBLIC | {"/config", "/healthz"}


def app(environ, start_response):
    environ["teachback.vercel"] = True
    path = environ.get("PATH_INFO", "")
    if path in ("/api", "/api/index", "/api/index.py"):
        args = parse_qs(environ.get("QUERY_STRING", ""))
        names = args.get("endpoint", [])
        path = "/" + names[0] if len(names) == 1 else ""
    environ["PATH_INFO"] = path if path in ROUTES else "/unavailable"
    return application(environ, start_response)
