"""Exercise the Vercel handler with offline Redis and model responses."""
import io
import json
import os
import unittest
from unittest.mock import patch
from wsgiref.util import setup_testing_defaults

from api.index import app
from shared_limits import SharedLimits, StoreUnavailable

HOST = "teachback-test.vercel.app"


class VercelTests(unittest.TestCase):
    def setUp(self):
        env = patch.dict(os.environ, dict(VERCEL_ENV="production", VERCEL_PROJECT_PRODUCTION_URL=HOST,
                         TEACHBACK_HOST="", SARVAM_API_KEY="fake-key", UPSTASH_REDIS_REST_TOKEN="fake-token",
                         UPSTASH_REDIS_REST_URL="https://sample.upstash.io"), clear=True)
        env.start()
        self.addCleanup(env.stop)
        store = patch.object(SharedLimits, "command", return_value="OK")
        self.command = store.start()
        self.addCleanup(store.stop)

    def call(self, path, post=False, **overrides):
        env = {}
        setup_testing_defaults(env)
        env.update(REQUEST_METHOD="POST" if post else "GET", PATH_INFO=path, HTTP_HOST=HOST,
                   HTTP_ORIGIN="https://" + HOST, HTTP_X_TEACHBACK_SESSION="x"*32,
                   CONTENT_TYPE="application/json", CONTENT_LENGTH="2", QUERY_STRING="")
        env["wsgi.input"] = io.BytesIO(b"{}")
        env.update(overrides)
        status = []
        raw = b"".join(app(env, lambda code, fields: status.append(int(code[:3]))))
        self.assertNotIn(b"fake-", raw)
        return status[0], json.loads(raw)

    def test_config_rewrite(self):
        code, data = self.call("/api/index", QUERY_STRING="endpoint=config")
        self.assertEqual((code, data["uploadMB"]), (200, 4))
        self.command.assert_called_once_with("SET", "tb:session:"+data["session"], "1", "EX", 7200)

    def test_health(self):
        self.command.return_value = "PONG"
        self.assertEqual(self.call("/healthz"), (200, {"ok": True}))
        self.command.return_value = None
        self.assertEqual(self.call("/healthz")[0], 503)

    def test_missing_store_fails_closed(self):
        with patch.dict(os.environ, UPSTASH_REDIS_REST_TOKEN=""):
            self.assertEqual(self.call("/config")[0], 503)
            self.assertEqual(self.call("/lesson", True)[0], 503)

    def test_validation_before_storage(self):
        self.assertEqual(self.call("/notes", True, CONTENT_LENGTH="4000001")[0], 413)
        self.assertEqual(self.call("/lesson", True, HTTP_ORIGIN="https://unrelated.example")[0], 403)
        self.assertEqual(self.call("/config", HTTP_HOST="unknown.example")[0], 403)
        self.assertEqual(self.call("/api/index", QUERY_STRING="endpoint=export")[0], 404)
        self.command.assert_not_called()

    def test_limits(self):
        self.command.side_effect = [-1, 12]
        self.assertEqual(self.call("/lesson", True)[0], 403)
        self.assertEqual(self.call("/notes", True)[0], 429)
        self.assertEqual(self.command.call_args.args[2], 5)

    @patch("hosted.app.process", return_value={"text":"ok"})
    def test_new_worker(self, process):
        session = self.call("/config")[1]["session"]
        self.command.return_value = 0
        self.assertEqual(self.call("/lesson", True, HTTP_X_TEACHBACK_SESSION=session), (200, {"text":"ok"}))
        self.assertEqual(self.command.call_args.args[3], "tb:session:" + session)
        process.assert_called_once()

    def test_storage_outage(self):
        self.command.side_effect = StoreUnavailable
        self.assertEqual(self.call("/config")[0], 503)
