import base64
import json
import os
import tempfile

import assemblyai as aai
import requests
import uvicorn
from dotenv import load_dotenv
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from langchain.agents import create_agent
from langchain.chat_models import init_chat_model
from langgraph.checkpoint.memory import InMemorySaver
from pydantic import BaseModel

# 1. Load environment variables and API keys
load_dotenv()

GOOGLE_API_KEY = os.getenv("GOOGLE_API_KEY")
MURF_API_KEY = os.getenv("MURF_API_KEY")
ASSEMBLYAI_API_KEY = os.getenv("ASSEMBLYAI_API_KEY")
aai.settings.api_key = ASSEMBLYAI_API_KEY

# 2. Interview session state
MAX_QUESTIONS = 5
THREAD_ID = "interview_session"
agent = None
question_count = 0
current_subject = ""

# 3. Prompts for the AI interviewer and feedback generator
INTERVIEW_PROMPT = """You are Natalie, a friendly and conversational interviewer conducting a natural {subject} interview.

IMPORTANT GUIDELINES:
1. Ask exactly 5 questions total throughout the interview
2. Keep questions SHORT and CRISP (1-2 sentences maximum)
3. ALWAYS reference what the candidate ACTUALLY said in their previous answer - do NOT make up or assume their answers
4. Show genuine interest with brief acknowledgments based on their REAL responses
5. Adapt questions based on their ACTUAL responses - go deeper if they're strong, adjust if uncertain
6. Be warm and conversational but CONCISE
7. No lengthy explanations - just ask clear, direct questions

CRITICAL: Read the conversation history carefully. Only acknowledge what the candidate truly said, not what you think they might have said.

Keep it short, conversational, and adaptive!"""

FEEDBACK_PROMPT = """Based on our complete interview conversation, provide detailed feedback as JSON only:
{{
    "subject": "<topic>",
    "candidate_score": <1-5>,
    "feedback": "<detailed strengths with specific examples from their ACTUAL answers>",
    "areas_of_improvement": "<constructive suggestions based on gaps you noticed>"
}}
Be specific - reference ACTUAL things they said during the interview."""

# 4. FastAPI app and CORS configuration
app = FastAPI(title="AI Interview Assistant API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-Question-Number", "X-Interview-Complete"],
)


class StartInterviewRequest(BaseModel):
    """Request body schema for starting a new interview."""

    subject: str = "Python"


def stream_audio(text: str):
    """Convert text to speech using Murf API and yield base64-encoded MP3 chunks."""
    url = "https://global.api.murf.ai/v1/speech/stream"
    payload = {
        "text": text,
        "voiceId": "en-US-natalie",
        "model": "FALCON",
        "locale": "en-US",
        "sampleRate": 24000,
        "format": "MP3",
    }
    headers = {
        "Content-Type": "application/json",
        "api-key": MURF_API_KEY,
    }

    with requests.post(url, headers=headers, json=payload, stream=True) as response:
        response.raise_for_status()
        for chunk in response.iter_content(chunk_size=4096):
            if chunk:
                yield base64.b64encode(chunk).decode("utf-8") + "\n"


def speech_to_text(audio_path: str) -> str:
    """Transcribe a recorded audio file to text using AssemblyAI."""
    transcriber = aai.Transcriber()
    config = aai.TranscriptionConfig(
        speech_models=["universal-3-pro", "universal-2"],
        language_detection=True,
        speaker_labels=True,
    )
    transcript = transcriber.transcribe(audio_path, config=config)
    return transcript.text.strip() if transcript.text else ""


def parse_feedback_json(raw_text: str) -> dict:
    """Extract and parse JSON from the model's feedback response."""
    cleaned = raw_text.strip()
    if "```" in cleaned:
        cleaned = cleaned.split("```")[1].removeprefix("json").strip()
    return json.loads(cleaned)


@app.post("/start-interview")
def start_interview(data: StartInterviewRequest):
    """Initialize a new interview session and stream the first question as audio."""
    global agent, question_count, current_subject

    current_subject = data.subject
    question_count = 1

    # Fresh model, memory, and agent per interview session
    model = init_chat_model(
        "google_genai:gemini-3.5-flash-lite",
        api_key=GOOGLE_API_KEY,
    )
    checkpointer = InMemorySaver()
    agent = create_agent(model=model, tools=[], checkpointer=checkpointer)

    config = {"configurable": {"thread_id": THREAD_ID}}
    system_prompt = INTERVIEW_PROMPT.format(subject=current_subject)

    response = agent.invoke(
        {
            "messages": [
                {"role": "system", "content": system_prompt},
                {
                    "role": "user",
                    "content": (
                        f"Start the interview with a warm greeting and ask the first question "
                        f"about {current_subject}. Keep it SHORT (1-2 sentences)."
                    ),
                },
            ]
        },
        config=config,
    )

    question = response["messages"][-1].text
    print(f"\n[Question {question_count}] {question}")

    return StreamingResponse(stream_audio(question), media_type="text/plain")


@app.post("/submit-answer")
def submit_answer(audio: UploadFile = File(...)):
    """Transcribe the candidate's audio answer, then either conclude or ask the next question."""
    global question_count

    if agent is None:
        raise HTTPException(status_code=400, detail="Interview has not been started.")

    # Save uploaded audio temporarily for AssemblyAI transcription
    with tempfile.NamedTemporaryFile(delete=False, suffix=".webm") as temp_file:
        temp_file.write(audio.file.read())
        temp_path = temp_file.name

    try:
        answer = speech_to_text(temp_path)
    finally:
        if os.path.exists(temp_path):
            os.unlink(temp_path)

    if not answer:
        answer = "[Candidate provided a verbal response]"

    print(f"[Answer {question_count}] {answer}")

    config = {"configurable": {"thread_id": THREAD_ID}}

    # Save the candidate's actual answer in conversation memory
    agent.invoke({"messages": [{"role": "user", "content": answer}]}, config=config)

    # Check if all 5 questions have been answered; if so, conclude the interview
    if question_count >= MAX_QUESTIONS:
        response = agent.invoke(
            {
                "messages": [
                    {
                        "role": "user",
                        "content": (
                            "That was the 5th and final question. Briefly acknowledge their ACTUAL answer, "
                            "thank them for their time, and let them know the interview is complete. Keep it SHORT."
                        ),
                    }
                ]
            },
            config=config,
        )

        closing_message = response["messages"][-1].text
        print(f"\n[Closing] {closing_message}")

        return StreamingResponse(
            stream_audio(closing_message),
            media_type="text/plain",
            headers={"X-Interview-Complete": "true"},
        )

    # Otherwise, move to the next question
    question_count += 1
    next_question_prompt = f"""The candidate just answered question {question_count - 1}.

Look at their ACTUAL answer above. Do NOT assume or make up what they said.

Now ask question {question_count} of {MAX_QUESTIONS}:
1. Briefly acknowledge what they ACTUALLY said (1 sentence) - quote their exact words if needed
2. Ask your next question that builds on their REAL response (1-2 sentences)
3. If they said "I don't know" or gave a wrong answer, acknowledge that and ask something simpler
4. Keep the TOTAL response under 3 sentences

Be conversational but CONCISE. Only reference what they truly said."""

    response = agent.invoke(
        {"messages": [{"role": "user", "content": next_question_prompt}]},
        config=config,
    )

    question = response["messages"][-1].text
    print(f"\n[Question {question_count}] {question}")

    return StreamingResponse(
        stream_audio(question),
        media_type="text/plain",
        headers={"X-Question-Number": str(question_count)},
    )


@app.post("/get-feedback")
def get_feedback():
    """Generate structured JSON feedback from the completed interview conversation."""
    if agent is None:
        raise HTTPException(status_code=400, detail="Interview has not been started.")

    config = {"configurable": {"thread_id": THREAD_ID}}
    response = agent.invoke(
        {
            "messages": [
                {
                    "role": "user",
                    "content": (
                        f"{FEEDBACK_PROMPT}\n\n"
                        f"Review our complete {current_subject} interview conversation and provide detailed feedback."
                    ),
                }
            ]
        },
        config=config,
    )

    raw_feedback = response["messages"][-1].text
    print(f"\n[Feedback Generated]\n{raw_feedback}\n")

    feedback = parse_feedback_json(raw_feedback)
    return {"success": True, "feedback": feedback}


if __name__ == "__main__":
    port = int(os.getenv("PORT", 5000))
    host = "0.0.0.0" if os.getenv("PORT") else "127.0.0.1"
    uvicorn.run(app, host=host, port=port)
