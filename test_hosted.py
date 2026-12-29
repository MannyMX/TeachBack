"""Render entry point checks. No external requests or actual credentials."""
import io
import json
import os
import unittest
from unittest.mock import patch
from wsgiref.util import setup_testing_defaults
from wsgiref.validate import validator

import hosted

HOST = "demo.onrender.com"


class HostingTests(unittest.TestCase):
    def setUp(self):
        for replacement in (patch.dict(os.environ, GROQ_API_KEY="", SARVAM_API_KEY="private-test-value",
                                       RENDER_EXTERNAL_HOSTNAME=HOST),
                            patch.object(hosted, "limits", hosted.Limits()),
                            patch("sarvam.send", side_effect=AssertionError("Unexpected API call"))):
            replacement.start()
            self.addCleanup(replacement.stop)
        self.session = self.call("/config")[1]["session"]

    def call(self, path, data=None, **headers):
        env = {}
        setup_testing_defaults(env)
        raw = data if isinstance(data, bytes) else json.dumps(data).encode()
        env.update(REQUEST_METHOD="GET" if data is None else "POST", QUERY_STRING="",
                   PATH_INFO=path, HTTP_HOST=HOST, HTTP_ORIGIN="https://" + HOST,
                   HTTP_X_TEACHBACK_SESSION=getattr(self, "session", ""),
                   CONTENT_LENGTH=str(len(raw)), CONTENT_TYPE="application/json")
        env["wsgi.input"] = io.BytesIO(raw)
        env.update(headers)
        response = []
        def start(status, fields):
            response.extend([int(status.split()[0]), dict(fields)])
        result = validator(hosted.application)(env, start)
        try:
            body = b"".join(result)
        finally:
            result.close()
        code, fields = response
        self.assertNotIn(b"private-test-value", body)
        self.assertEqual(fields["Cache-Control"], "no-store")
        self.assertEqual(int(fields["Content-Length"]), len(body))
        return code, json.loads(body) if fields["Content-Type"] == "application/json" else body

    def test_health_and_missing_config(self):
        self.assertEqual(self.call("/healthz"), (200, {"ok": True}))
        for name in ("SARVAM_API_KEY", "RENDER_EXTERNAL_HOSTNAME"):
            with patch.dict(os.environ, {name: ""}):
                self.assertEqual(self.call("/healthz")[0], 503)
                self.assertEqual(self.call("/lesson", {})[0], 503)

    def test_public_files(self):
        for path in ("/", "/lesson.js", "/style.css"):
            self.assertEqual(self.call(path)[0], 200)
        status, video = self.call("/demo.mp4")
        self.assertEqual(status, 200)
        self.assertEqual(video[4:8], b"ftyp")
        config = self.call("/config")[1]
        self.assertTrue(config["hosted"])
        self.assertEqual(len(config["languages"]), 12)
        for path in ("/.env", "/app.py", "/hosted.py", "/viva", "/../../sarvam.py"):
            self.assertEqual(self.call(path)[0], 404)
        for path in ("/plan", "/dub", "/export", "/other"):
            self.assertEqual(self.call(path, {})[0], 404)

    @patch("sarvam.chat")
    def test_learning_path_and_lesson_context(self, chat):
        topics = [{"title": title, "difficulty": difficulty} for title, difficulty in
                  [("Tree Terminology", "Easy"), ("Traversals", "Medium"), ("Diameter", "Hard")]]
        chat.return_value = json.dumps({"topics": topics + [topics[0], {}, {"title": "Trees in DSA", "difficulty": "Easy"}]})
        data = dict(language="Hinglish", level="Interview Prep", topic="Trees in DSA", notes="private notes")
        self.assertEqual(self.call("/path", data), (200, {"topics": topics, "provider": "Sarvam"}))
        messages, _, model = chat.call_args.args
        self.assertEqual(model, "sarvam-105b")
        self.assertIn("Interview Prep", messages[0]["content"])
        self.assertNotIn("private notes", str(messages))
        chat.return_value = "Question"
        data.update(parent=data["topic"], topic="Traversals", turns=[], review=False)
        self.assertEqual(self.call("/lesson", data)[0], 200)
        self.assertIn("Trees in DSA", chat.call_args.args[0][1]["content"])
        data.update(turns=["Mistake", "My explanation", "Follow up"], review=True, question="Example?")
        for route in ("/lesson", "/exam"):
            self.assertEqual(self.call(route, data)[0], 200)
            self.assertIn("Interview Prep", chat.call_args.args[0][0]["content"])
        self.assertNotIn("private notes", str(chat.call_args.args[0]))
        self.assertIn("Trees in DSA", str(chat.call_args.args[0]))

    @patch("sarvam.chat")
    def test_path_validation(self, chat):
        for level in ["unknown", [], None]:
            self.assertEqual(self.call("/path", dict(level=level, language="English", topic="Trees"))[0], 400)
        self.assertEqual(self.call("/path", dict(language="English", topic="  "))[0], 400)
        chat.assert_not_called()
        chat.return_value = '{"topics":[]}'
        self.assertEqual(self.call("/path", dict(language="English", topic="Trees"))[0], 502)

    @patch("sarvam.send")
    def test_large_syllabus_has_a_separate_response_budget(self, send):
        topics = [{"title": f"Chapter {n} in the subject", "difficulty": "Easy"} for n in range(55)]
        content = json.dumps({"topics": topics})
        self.assertGreater(len(content), 2500)
        send.return_value = {"choices": [{"message": {"content": content}, "finish_reason": "stop"}]}
        self.assertEqual(self.call("/path", {"topic": "Physics", "language": "English"})[1]["topics"], topics)
        self.assertGreater(send.call_args.args[2]["max_tokens"], 2048)
        send.return_value = {"choices": [{"message": {"content": "Example?"}}]}
        self.call("/lesson", dict(topic="Physics", language="English", turns=[], review=False))
        self.assertEqual(send.call_args.args[2]["max_tokens"], 2048)

    @patch("sarvam.chat")
    def test_subject_breadth(self, chat):
        titles = ["Arrays", "Strings", "Linked Lists", "Stacks", "Queues", "Hashing", "Sorting",
                  "Searching", "Recursion", "Trees", "Graphs", "Dynamic Programming", "Heaps", "Greedy"]
        entries = [{"title": title, "difficulty": "Medium"} for title in titles]
        chat.return_value = json.dumps({"topics": entries})
        code, result = self.call("/path", {"topic": "DSA", "language": "English"})
        self.assertEqual(code, 200)
        self.assertEqual(result["topics"], entries)
        prompt = chat.call_args.args[0][0]["content"]
        self.assertNotIn("Tree", prompt)
        self.assertNotIn("DSA", prompt)
        self.assertIn("major branches", prompt)

    @patch.dict(os.environ, GROQ_API_KEY="groq-test")
    @patch("app.http.client.HTTPSConnection")
    def test_groq_uses_only_scope_and_level(self, connection):
        data = dict(topic="Mechanics", ancestors=["Physics"], notes="hidden notes",
                    turns=["hidden talk"], language="Hindi", level="School")
        entries = [{"title": title, "difficulty": "Easy"} for title in ["Motion", "Forces", "Physics"]]
        message = {"content": json.dumps({"topics": entries})}
        response = connection.return_value.getresponse.return_value
        response.status = 200
        response.read.return_value = json.dumps({"choices": [{"message": message, "finish_reason": "stop"}]})
        self.assertEqual(self.call("/path", data), (200, {"topics": entries[:2], "provider": "Groq"}))
        method, url, body, headers = connection.return_value.request.call_args.args
        self.assertEqual(headers["Authorization"], "Bearer groq-test")
        self.assertEqual(method, "POST")
        self.assertEqual(url, "/openai/v1/chat/completions")
        payload = json.loads(body)
        self.assertTrue(payload["response_format"]["json_schema"]["strict"])
        self.assertEqual(payload["model"], "openai/gpt-oss-120b")
        self.assertIn("School", payload["messages"][0]["content"])
        self.assertEqual(json.loads(payload["messages"][1]["content"]),
                         {"topic": "Mechanics", "ancestors": ["Physics"]})
        self.assertNotIn("hidden", str(payload))
        connection.return_value.close.assert_called_once()

    @patch.dict(os.environ, GROQ_API_KEY="groq-test")
    @patch("sarvam.chat")
    @patch("app.http.client.HTTPSConnection")
    def test_groq_fallback(self, connection, chat):
        data = dict(topic="Music Theory", language="English")
        chat.return_value = json.dumps({"topics": [{"title": name, "difficulty": "Easy"}
                                                   for name in ["Rhythm", "Harmony", "Melody"]]})
        response = connection.return_value.getresponse.return_value
        for status in [401, 429, 503, 200]:
            response.status = status
            response.read.return_value = b'invalid response'
            code, result = self.call("/path", data)
            self.assertEqual((code, result["provider"]), (200, "Sarvam"))
            self.assertEqual(chat.call_args.args[1], "private-test-value")
        connection.return_value.request.side_effect = TimeoutError()
        self.assertEqual(self.call("/path", data)[1]["provider"], "Sarvam")
        self.assertEqual(chat.call_count, 5)

    @patch.dict(os.environ, GROQ_API_KEY="groq-test")
    @patch("app.groq_path")
    def test_bad_ancestors_rejected_before_generation(self, groq):
        for value in ["a", ["a" * 101], [None], ["a"] * 17]:
            self.assertEqual(self.call("/path", dict(language="English", topic="Cells", ancestors=value))[0], 400)
        groq.assert_not_called()

    def test_origin_session_and_size(self):
        for args in ({"HTTP_ORIGIN": ""}, {"HTTP_ORIGIN": "https://elsewhere.example"},
                     {"HTTP_HOST": "elsewhere.example"}, {"HTTP_X_TEACHBACK_SESSION": ""}):
            self.assertEqual(self.call("/lesson", {}, **args)[0], 403)
        self.assertEqual(self.call("/notes", b"x", CONTENT_LENGTH="5000001")[0], 413)
        self.assertEqual(self.call("/lesson", b"x", CONTENT_LENGTH="360001")[0], 413)
        self.assertEqual(self.call("/lesson", b"invalid")[0], 400)

    @patch("sarvam.chat", return_value="A question")
    def test_public_teaching(self, chat):
        data = dict(language="Hinglish", topic="Logic", turns=[], review=False)
        self.assertEqual(self.call("/lesson", data), (200, {"text": "A question"}))
        self.assertEqual(chat.call_args.args[1], "private-test-value")
        chat.side_effect = RuntimeError("private-test-value")
        self.assertEqual(self.call("/lesson", data)[0], 502)

    @patch("sarvam.speech", return_value="Transcript")
    def test_recording(self, speech):
        self.assertEqual(self.call("/speak", b"clip", CONTENT_TYPE="audio/webm; codecs=opus",
                                   HTTP_X_LANGUAGE="Hindi"), (200, {"text": "Transcript"}))
        speech.assert_called_once_with(b"clip", "audio/webm", "Hindi", "private-test-value", False)

    @patch("sarvam.extract", return_value={"text": "Notes"})
    def test_document_limit(self, extract):
        for expected in [200, 200, 429]:
            self.assertEqual(self.call("/notes", b"%PDF", CONTENT_TYPE="application/pdf",
                                       HTTP_X_LANGUAGE="English")[0], expected)
        self.assertEqual(extract.call_count, 2)

    @patch("hosted.time.monotonic", return_value=100)
    def test_rolling_limits(self, clock):
        limits = hosted.Limits()
        for _ in range(20):
            token = limits.issue()
            for _ in range(15):
                self.assertIsNone(limits.reserve(token, "/lesson"))
            self.assertEqual(limits.reserve(token, "/lesson")[0], 429)
        clock.return_value += 61
        self.assertEqual(limits.reserve(limits.issue(), "/lesson")[0], 429)
        clock.return_value += 3600
        self.assertIsNone(limits.reserve(token, "/lesson"))
        clock.return_value += 3600
        self.assertEqual(limits.reserve(token, "/lesson")[0], 403)
