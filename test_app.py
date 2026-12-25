import io
import json
import unittest
from urllib.error import HTTPError
from unittest.mock import patch
import app
import sarvam as api
import base64
import wave


class LessonTests(unittest.TestCase):
    def setUp(self):
        self.lesson = dict(topic="Mealy vs Moore", language="Hinglish", turns=[], review=False)

    def test_first_call(self):
        response = {"choices": [{"message": {"content": "Does Moore depend on inputs?"}}]}
        with patch("app.request.urlopen", return_value=io.BytesIO(json.dumps(response).encode())) as post:
            reply = api.chat(app.make_messages(self.lesson), "offline-test")
            req = post.call_args.args[0]
            self.assertEqual(req.get_method(), "POST")
            self.assertEqual(req.get_header("Api-subscription-key"), "offline-test")
            self.assertEqual(json.loads(req.data)["model"], "sarvam-105b")
            self.assertIn("Moore", reply)

    @patch.dict("os.environ", {"SARVAM_API_KEY": "old-value"})
    @patch("sarvam.getpass.getpass", return_value=' "Bearer fresh-value" ')
    def test_hidden_prompt_overrides_environment(self, prompt):
        self.assertEqual(api.read_key(prompt=True), "fresh-value")
        prompt.assert_called_once()

    @patch("sarvam.getpass.getpass", return_value="incomplete...key")
    def test_reject_masked_key(self, prompt):
        with self.assertRaises(SystemExit):
            api.read_key(prompt=True)

    def test_rejected_key_message_hides_sensitive_data(self):
        body = b'{"error":{"code":"invalid_api_key_error","message":"secret-value"}}'
        error = HTTPError(api.API, 403, "Forbidden", {}, io.BytesIO(body))
        message = api.http_problem(error)
        self.assertIn("invalid_api_key_error", message)
        self.assertIn("--prompt-key", message)
        self.assertNotIn("secret-value", message)

    def test_unknown_403_does_not_claim_invalid_key(self):
        error = HTTPError(api.API, 403, "Forbidden", {}, io.BytesIO(b"<html>internal data</html>"))
        message = api.http_problem(error)
        self.assertIn("403", message)
        self.assertNotIn("invalid_api_key_error", message)
        self.assertNotIn("internal data", message)

    def test_follow_up_and_review(self):
        self.lesson["turns"] = ["Kabir's misconception", "Only the state."]
        messages = app.make_messages(self.lesson)
        self.assertEqual([m["role"] for m in messages], ["system", "user", "assistant", "user"])
        self.lesson["turns"].append("Kabir's follow-up")
        self.lesson["review"] = True
        review = app.make_messages(self.lesson)[1]["content"]
        self.assertIn("Only the state.", review)
        self.assertNotIn("Kabir", review)

    def test_review_requires_teaching(self):
        self.lesson["review"] = True
        with self.assertRaises(ValueError):
            app.make_messages(self.lesson)

    def test_all_ten_indian_language_routes(self):
        codes = set()
        for lang, (code, native) in api.LANGUAGES.items():
            if lang in ("English", "Hinglish"):
                continue
            with self.subTest(lang=lang), patch("sarvam.send") as send:
                codes.add(code)
                self.lesson["language"] = lang
                self.assertIn(native, app.make_messages(self.lesson)[0]["content"])
                send.return_value = {"audios": ["audio"], "transcript": "hello", "text": "note",
                                     "translated_text": "text"}
                api.listen("word", lang, "test")
                self.assertEqual(send.call_args.args[2]["language_code"], code)
                api.speech(b"clip", "audio/webm", lang, "test")
                self.assertEqual(send.call_args.args[2]["language_code"], code)
                api.speech(b"clip", "audio/webm", lang, "test", True)
                self.assertEqual(send.call_args.args[0], "/v2/dictate")
                api.translate("hello", "English", lang, "test")
                self.assertEqual(send.call_args.args[2]["target_language_code"], code)
        self.assertEqual(len(codes), 10)

    @patch("sarvam.chat", return_value="Answer")
    def test_student_cannot_see_reference(self, chat):
        self.lesson.update(notes="hidden notes", turns=["wrong", "what I taught", "followup"], question="why?")
        app.exam(self.lesson, "test")
        messages, _, model = chat.call_args.args
        self.assertEqual(model, "gemma4")
        self.assertIn("what I taught", messages[1]["content"])
        self.assertNotIn("hidden notes", messages[1]["content"])
        self.assertNotIn("followup", messages[1]["content"])

    @patch("sarvam.send")
    def test_document(self, send):
        send.side_effect = [{"job_id": "a-b"}, {"status": "completed"},
                            {"documents": [{"pages": [{"blocks": [{"text": "Logic"}]}]}]}]
        self.assertEqual(api.extract(b"%PDF-1", "application/pdf", "English", "test")["text"], "Logic")
        with self.assertRaises(api.Invalid):
            api.extract(b"bad", "image/png", "English", "test")

    @patch("sarvam.send")
    def test_adaptive_question(self, send):
        send.side_effect = [{"answers": {"focus": {"choice": "example"}}},
                            {"choices": [{"message": {"content": "What example?"}}]}]
        self.lesson["turns"] = ["Explain?", "An abstract rule"]
        result = app.lesson(self.lesson, "test")
        self.assertIn("example", result["focus"])
        self.assertIn("example", send.call_args.args[2]["messages"][0]["content"])

    @patch("sarvam.send")
    def test_planner(self, send):
        send.side_effect = [{"id":"session"}, {"responseId":"reply"}, {"status":"completed"},
                            {"output":[{"parts":[{"type":"text", "text":"Plan"}]}]}]
        with patch.dict("os.environ", {"SARVAM_REVISION_AGENT_ID":"local-test"}):
            self.assertEqual(api.revision_plan("topic","review","Hindi","test"),"Plan")

    @patch("sarvam.send")
    @patch("sarvam.request.urlopen")
    def test_dub_uses_preset_and_odia_code(self, upload, send):
        f = io.BytesIO()
        with wave.open(f, "wb") as audio:
            audio.setparams((1, 2, 16000, 0, "NONE", "NONE"))
            audio.writeframes(bytes(400))
        send.side_effect = [{"audios":[base64.b64encode(f.getvalue()).decode()]},
                            {"data":{"upload_url":"https://example.org/put","job_id":"dub_1"}}, {},
                            {"data":{"status":"completed"}},
                            {"data":{"exports":[{"export_type":"audio","status":"completed",
                                                 "download_url":"https://example.org/out"}]}}]
        job = api.dub_review("test","Hindi","Odia","test")
        params = send.call_args_list[1].args[2]
        self.assertFalse(params["voice_cloning"])
        self.assertEqual(params["target_langs"], ["or-IN"])
        self.assertNotIn("Api-subscription-key",upload.call_args.args[0].headers)
        self.assertEqual(api.dub_status(job,"test")["url"],"https://example.org/out")

    @patch("sarvam.request.urlopen")
    def test_multipart(self, post):
        post.return_value = io.BytesIO(b'{"transcript":"OK"}')
        self.assertEqual(api.speech(b"clip","audio/webm","Hinglish","test"),"OK")
        body = post.call_args.args[0].data
        for field in (b'codemix', b'saaras:v4', b'hi-IN', b'clip', b'name="file"'):
            self.assertIn(field,body)
