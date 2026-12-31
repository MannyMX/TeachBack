"""Atomic rolling limits for Vercel. Store only random session IDs and timestamps."""
import json
import os
import re
import secrets
import time
from urllib import request


class StoreUnavailable(Exception):
    pass


# Check every quota before charging any of them. Each sorted set expires
# after its window, independent of the lifetime of the Python worker.
RESERVE = """
if redis.call('EXISTS', KEYS[1]) == 0 then return -1 end
local now = tonumber(ARGV[1])
for i = 2, #KEYS do
  local window = tonumber(ARGV[2*i-1])
  local limit = tonumber(ARGV[2*i])
  redis.call('ZREMRANGEBYSCORE', KEYS[i], '-inf', now-window)
  if redis.call('ZCARD', KEYS[i]) >= limit then
    local first = redis.call('ZRANGE', KEYS[i], 0, 0, 'WITHSCORES')
    return math.max(1, math.ceil((tonumber(first[2])+window-now)/1000))
  end
end
for i = 2, #KEYS do
  redis.call('ZADD', KEYS[i], now, ARGV[2])
  redis.call('PEXPIRE', KEYS[i], tonumber(ARGV[2*i-1]))
end
return 0
"""


class SharedLimits:
    def __init__(self):
        self.url = (os.getenv("UPSTASH_REDIS_REST_URL") or os.getenv("KV_REST_API_URL", "")).rstrip("/")
        self.token = os.getenv("UPSTASH_REDIS_REST_TOKEN") or os.getenv("KV_REST_API_TOKEN")
        self.ready = bool(self.token and re.fullmatch(r"https://[a-zA-Z0-9.-]+\.upstash\.io", self.url))

    def command(self, *args):
        if not self.ready:
            raise StoreUnavailable
        try:
            req = request.Request(self.url, json.dumps(args).encode(),
                                  {"Authorization": "Bearer " + self.token, "Content-Type": "application/json"})
            with request.urlopen(req, timeout=5) as res:
                return json.load(res)["result"]
        except Exception:
            raise StoreUnavailable from None

    def issue(self):
        session = secrets.token_urlsafe(24)
        if self.command("SET", "tb:session:" + session, "1", "EX", 7200) != "OK":
            raise StoreUnavailable
        return session

    def reserve(self, token, path):
        result = -1
        if re.fullmatch(r"[A-Za-z0-9_-]{32}", token):
            keys = ["tb:session:" + token, "tb:user:" + token, "tb:all"]
            args = [60000, 15, 3600000, 300]
            if path == "/notes":
                keys.extend(["tb:docs:" + token, "tb:documents"])
                args.extend([3600000, 2, 3600000, 10])
            result = self.command("EVAL", RESERVE, len(keys), *keys,
                                  int(time.time()*1000), secrets.token_hex(16), *args)
        if type(result) is not int or result < -1:
            raise StoreUnavailable
        if result == -1:
            return 403, "Demo session expired. Save any work and refresh the page."
        if result:
            return 429, f"Demo usage limit reached. Try again in {result} seconds."
