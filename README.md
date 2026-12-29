# TeachBack

**Learn by teaching an AI student.**

You know the formula for gradient descent. Then Kabir asks, “If a bigger step gets us downhill faster, why would we ever use a small one?”

TeachBack is inspired by the [Feynman Technique](https://www.fairmontstate.edu/student-services/student-success/library/feynman-technique.aspx). Explaining an idea in plain language helps you notice where your understanding breaks down. Kabir gives you someone to teach and a way to test whether your explanation holds up.

[**Try TeachBack**](https://54.79.115.212/) · [Watch the 57-second sample lesson](https://54.79.115.212/demo.mp4) · [Backup classroom](https://teachback-ai-zroc.onrender.com/) · [Run locally](#run-locally)

[![Hosting check](https://github.com/MannyMX/TeachBack/actions/workflows/hosting.yml/badge.svg)](https://github.com/MannyMX/TeachBack/actions/workflows/hosting.yml)
![Python 3.10+](https://img.shields.io/badge/Python-3.10%2B-306998)

[![TeachBack classroom with topic, level and language controls](docs/classroom.png)](https://54.79.115.212/)

## Teach a lesson

1. **Pick a level and topic.** Explore an AI-generated [learning path](docs/guide.md#learning-paths) or start with Quick Teach. You can bring your own notes.
2. **Correct Kabir.** He starts with a deliberate mistake. Explain the fix by voice or text, then answer his follow-up.
3. **Test your explanation.** Give Kabir a new example. For gradient descent, ask what happens when a step overshoots the minimum.
4. **Review.** See what you explained clearly, what you missed and what to practise next.
5. **Revisit a concept.** Open the dashboard to see your streak, average score and lesson history. Teach again starts a fresh lesson at the same level and in the same language. The dashboard uses the latest score for each topic and level to suggest what to practise first.

<details>
<summary>See a sample mastery report from a Hinglish lesson</summary>

![Sample review showing accuracy, clarity, examples and student application](docs/review.png)

The walkthrough uses scripted example responses to illustrate the flow. Scores in live lessons are AI estimates.

</details>

The dashboard keeps the last 100 review summaries in this browser. It stores topic and path titles, dates, levels, languages and scores. You can clear them independently of your learning paths.

Teach in English, Hinglish, Hindi, Bengali, Tamil, Telugu, Marathi, Gujarati, Kannada, Malayalam, Punjabi or Odia. Suggested topic titles stay in English.

## How it works

The Python backend serves the classroom and keeps API keys on the server. Topic search and learning paths use Sarvam 105B by default. Set `GROQ_API_KEY` to use GPT-OSS 120B on Groq for topic suggestions and paths, with automatic fallback to Sarvam. Note-based discovery stays on Sarvam.

```mermaid
flowchart LR
    UI[Classroom] --> API[Python backend]
    API --> Teaching[Dialogue and review]
    API --> Exam[Independent test]
    API --> Input[Voice, translation and notes]
    Teaching --> Models[105B and Prism]
    Exam --> Gemma[Gemma 4 on Token Factory]
    Input --> Tools[Sarvam speech and document APIs]
```

**What can Kabir see during a test?** The [exam request](app.py) uses your topic, parent subjects, level, submitted explanations and new question. It leaves out your reference notes and Kabir’s earlier replies. The model can still draw on prior knowledge, so check the evidence it quotes from your explanation.

| Sarvam product | Role |
| --- | --- |
| Sarvam 105B | Suggests topics, backs up path generation, generates Kabir’s questions and reviews explanations |
| Prism | Chooses whether Kabir asks for clarification, an example or an application |
| Token Factory | Runs the independent test with Gemma 4 |
| Saaras and Bulbul | Transcribe spoken explanations and read replies aloud |
| Mayura | Translates replies and reviews |
| Dictate and Document AI | Turn recordings, PDFs and images into editable notes |
| Content Studio | Dubs reviews using a preset voice in the local app |
| Cowork and Voice Agents | Enable optional local revision plans and oral practice |

## Run locally

Use Python 3.10+ and a [Sarvam API key](https://indus.sarvam.ai/). The local server uses the Python standard library.

```bash
git clone https://github.com/MannyMX/TeachBack.git
cd TeachBack
python app.py
```

Enter your key at the hidden prompt or set `SARVAM_API_KEY` in your environment. On Windows, you can also launch `Start.bat`. Run `python -m unittest -q` for backend tests. Run `node test_search.cjs` and `node test_dashboard.cjs` for search, session recovery and progress checks.

The public classroom runs on [AWS Lightsail](deploy/lightsail/README.md) with Gunicorn and WSGI. Render hosts a backup. GitHub Actions checks the build and server startup. The server keeps the key private and limits requests and uploads. Avoid sensitive material in topic searches, lessons and files.

[Deployment, usage limits and troubleshooting](docs/guide.md) · [Optional integrations](docs/guide.md#optional-extensions)

## Developer

[Mayank Garg](https://github.com/MannyMX)

Built for the Sarvam Year-End Hackathon · Learn a New Skill
