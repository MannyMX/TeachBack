# TeachBack guide

[Return to TeachBack](../README.md) · [Open the classroom](https://54.79.115.212/) · [Lightsail deployment](../deploy/lightsail/README.md) · [Render backup](https://teachback-ai-zroc.onrender.com/)

## Deploy the public classroom on Render

Connect this repository as a Python 3 Web Service on the main branch. Leave the root directory blank and enable auto-deploy on commit. A single free instance is enough for a small demo. Set the following fields.

| Setting | Value |
| --- | --- |
| Build Command | `pip install -r requirements.txt && python -m unittest -q && gunicorn --check-config hosted:application` |
| Start Command | `gunicorn --bind 0.0.0.0:$PORT --workers 1 --threads 8 --timeout 180 hosted:application` |
| Health Check Path | `/healthz` |
| Environment variable | `SARVAM_API_KEY` (secret value entered directly in Render) |

Render provides PORT and RENDER_EXTERNAL_HOSTNAME automatically. Use the assigned HTTPS onrender.com address. The server checks both the host and browser origin against that hostname. Custom domains need a matching configuration change. The health check tests that the service has its key and hostname configured. It makes no paid request and cannot verify the key. After deploy, try a lesson in a private browser window.

The public demo supports topic discovery, lessons, exams, reviews, audio, translation and notes. Dubbing, managed plans and the optional viva embed stay local. The public server accepts up to four concurrent lesson operations. Each two-hour browser session allows 15 requests per minute and two document imports per hour. Across all sessions the worker accepts 300 operations per hour, including at most 10 document imports. These rolling limits count attempts. Reloading gets a new session, and restarts clear all counters. Keep one worker and one instance. One operation can involve several Sarvam calls, so monitor actual credit usage and suspend the service when the demo ends.

## Run locally

Use Python 3.10 or newer, a current browser and a [Sarvam API key](https://indus.sarvam.ai/). No third-party Python dependencies are required.

1. Download and extract the repository, or clone it with `git clone https://github.com/MannyMX/TeachBack.git`.
2. Open the extracted folder. On Windows double-click **Start.bat**. In a terminal run `python app.py` or `python3 app.py`.
3. Paste your key at the hidden terminal prompt and press Enter. Alternatively set the environment variable `SARVAM_API_KEY` before launching. Keep the key out of files, Git and browser code.
4. Leave the terminal open. Use the browser tab that opens or the exact local URL printed in the terminal. Stop the app with Ctrl+C.

### If Sarvam returns 403

Close the previous server with Ctrl+C. Run `python app.py --prompt-key` from this folder. This ignores any old environment key for one session. Paste a complete API key from [Indus](https://indus.sarvam.ai/) at the hidden prompt, then open the newly printed address. Never paste the key into the command itself.

An `invalid_api_key_error` means Sarvam rejected the key. A generic 403 can also come from an intermediary. If it persists, run `python check_live.py --prompt-key` to test without the browser. This uses credits if authenticated. Share only the error code and step that failed.

### If a lesson fails to start

Stop the old server and check that the new terminal says **TeachBack 1.1**. Run `python check_live.py --meet --prompt-key` to test the opening question about Mealy vs Moore Machines in Hinglish without the browser. Use the same key you use for the app. The command uses real credits.

Kabir uses Sarvam 105B Conversations for dialogue and the flagship 105B for reviews. An empty, truncated or oversized reply can trigger one extra generation on the other model. A missing conversation model can also trigger one fallback. An authentication failure, declined request or rate limit does not cause an automatic retry.

If the problem persists, share just the bracketed code. For example, `[EMPTY_REPLY]` means the service returned no visible text, `[REPLY_LIMIT]` means the model stopped at the token limit, and `[NOT_JSON]` means the server got something other than JSON. Never share your key.

## Try a one-minute lesson

1. Choose **Mealy vs Moore machines** and **Hinglish**. Click **Quick Teach**. Listen to the misconception.
2. Say or type “Moore mein output sirf current state par depend karta hai. Mealy mein current state aur input dono par.” Check the transcript, then choose **Teach Kabir**.
3. Select **Test Kabir**. Ask “If the input changes but the state stays fixed, can a Moore output change?” Try a second question about a concept you never taught. Notice what Kabir can justify from your explanation.
4. Choose **Review my teaching**. Translate the review or save the lesson locally.

### Learning paths

Enter a subject such as **DSA** and select **Explore subtopics**. Open a row to see its subtopics, or press **Teach** to start a lesson on that row. The links above the heading take you back to a broader subject. **Quick Teach** skips the path.

**Regenerate** refreshes the current list. Matching titles keep their ratings and branches. Previously opened or rated topics that no longer match remain under **Previously studied topics**. Opening a legacy path from search refreshes it the first time. The Topics menu still lets you view an older list before refreshing. AI-generated syllabi can omit topics.

**Optional Groq setup.** Create a key at [Groq Console](https://console.groq.com/keys). Set `GROQ_API_KEY` in the server environment and keep `SARVAM_API_KEY` configured. Groq can receive the topic and level for autocomplete, plus parent titles for path generation. If the key is missing, a request fails or the result is unusable, Sarvam 105B generates the list. The provider label identifies the source of each saved list. Regenerate a saved list to use a newly configured provider. Note-based searches, lessons, reviews and voice continue to use Sarvam.

After a review, mark the topic **Mastered** or **Needs revision** based on your own confidence. Choose **Back to learning path** to continue. Reopen a path under **Topics**. This browser saves the eight most recent paths, levels and self-ratings in local storage. Use **Remove saved path** to erase one. Notes and conversations are excluded. Notes remain attached within the current setup until you clear them or refresh.

### Topic search

Type a subject or description in **Topic**. Local matches appear immediately. For ambiguous terms such as Trees, choose a meaning or type a more specific title. After a 500 ms pause, other uncached searches of three or more characters go to the configured search provider for English academic titles, spelling corrections and related concepts. Kabir continues in your selected language. Use the arrow keys and Enter to pick a title, or press Enter without highlighting a match to explore your original wording. Escape closes the list.

Searches use API credits. The tab caches the last 40 results and limits automatic searches to nine per minute, including transient retries. Autocomplete only sends the search text, level and language, without attached notes. Avoid sensitive text. The Notes tab has its own explicit extraction action.

In the Notes tab, use **Find topics from these notes** after pasting, dictating or reading a document. The model suggests lessons from the reference text. It does not verify that every statement in the reference is correct. Topic discovery is an optional API call, and students can still start directly with a custom topic if suggestions are unavailable.

Try descriptions such as "Why does a plane stay in the air?", "How do interest rates affect savings?", or "Why is the loss going down when I train a model?".

### Languages

Lesson prompts, speech recognition, playback and translation are configured for Hindi, Bengali, Tamil, Telugu, Marathi, Gujarati, Kannada, Malayalam, Punjabi and Odia. English and conversational Hinglish are also available for lessons. Navigation is in English. Hinglish uses Hindi speech settings with mixed-language transcription.

## Optional extensions

These controls stay hidden until configured. Neither is needed for the core lesson.

- **Revision plan.** Deploy a [Managed Agent](https://docs.sarvam.ai/managed-agents/overview) for short study plans without external tools. Set `SARVAM_REVISION_AGENT_ID` to its deployed ID. After review, select **3-day revision plan**. The agent receives the topic and review in a stored session.
- **Live viva.** Set up a [Sarvam Voice Agent](https://docs.sarvam.ai/voice-agents/overview) to ask for the topic, pose one oral question at a time and close with feedback. Save its official public embed snippet as `voice-agent.local.html` beside the app. Never include a private key. The optional **Live viva** link opens a separate session after review. This file is ignored by Git.

## Checks

- `python -m unittest -v` runs offline tests with simulated responses.
- `python check_live.py --discover` tests AI topic discovery with a real Sarvam request. Check that the suggestions match the description. It uses credits.
- `python check_live.py` starts a short Hindi lesson using real credits. Add `--all` for ten languages, normally 40 calls plus any recovery attempts. Inspect the answers yourself. Script detection alone cannot distinguish Hindi from Marathi.
- Test voice, uploads and translations separately in the browser. Optional services depend on account access. A successful offline test does not verify a live API.

## Privacy and limitations

The local Python server forwards lesson text and selected uploads to Sarvam. Stopping a recording sends that clip for transcription. Work with non-sensitive examples. The app keeps the lesson in the current tab until you refresh or start over. **Save lesson** downloads a plain text copy. Provider retention policies apply.

Keep the local server bound to loopback. The public demo forwards submitted lesson content and files through the host to Sarvam. Avoid sensitive information. AI feedback can be inaccurate, and even a model with limited context may use prior knowledge. Check claims against the course material. Local dubbing requests additional credits and may take several minutes.
