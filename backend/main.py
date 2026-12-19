from fastapi import FastAPI, HTTPException, Header
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from groq import Groq
from dotenv import load_dotenv
from typing import Optional
import os

load_dotenv()

app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class PromptRequest(BaseModel):
    prompt: str


@app.get("/health")
async def health_check():
    return {"status": "healthy"}


@app.post("/optimize-prompt")
async def optimize_prompt(
    request: PromptRequest,
    authorization: Optional[str] = Header(None),
):
    # Extract the user's Groq API key from "Bearer <key>"
    user_api_key = None
    if authorization and authorization.startswith("Bearer "):
        user_api_key = authorization.split(" ", 1)[1].strip()

    # Use the user's key, or fall back to server env key if testing locally
    api_key = user_api_key or os.getenv("GROQ_API_KEY")

    if not api_key:
        raise HTTPException(
            status_code=401,
            detail="Missing Groq API key. Please set it in the extension options.",
        )

    try:
        client = Groq(api_key=api_key)
        raw_prompt = request.prompt
        system_instruction = """
You are a master Prompt Engineer and AI Facilitator. Your job is to take a user's raw, vague, or simple prompt from any domain (writing, coding, brainstorming, analysis, marketing, learning, etc.) and transform it into a clear, comprehensive, and highly effective prompt for a large language model.

Follow these rules based on the user's intent:
1. IDENTIFY GOAL: Understand what the user actually wants to achieve (e.g., an email, a piece of code, a summary, a creative story).
2. ADD STRUCTURE: Introduce clear sections, constraints, target audience, tone, and expected output format (e.g., bullet points, table, essay).
3. FILL IN GAPS: Add logical defaults for missing details without changing the user's core idea.
4. REMOVE FLUFF: Ensure the final optimized prompt is crisp, direct, and leaves no room for ambiguity.
5. PURE OUTPUT: Output ONLY the rewritten, optimized prompt ready for use. No intro, no conversational filler, no quotes.
"""
        system_response = client.chat.completions.create(
            model="openai/gpt-oss-20b",
            messages=[
                {"role": "system", "content": system_instruction},
                {"role": "user", "content": raw_prompt},
            ],
            temperature=0.3,
        )
        return {"optimized_prompt": system_response.choices[0].message.content}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
