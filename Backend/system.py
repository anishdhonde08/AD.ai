import os
import json
import asyncio
from typing import List, Optional
from fastapi import FastAPI, HTTPException, Header
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from dotenv import load_dotenv

# Load environment variables from .env
load_dotenv()

app = FastAPI(
    title="Groq Chatbot API",
    description="Backend API powered by Groq and FastAPI",
    version="1.0.0"
)

# Enable CORS for frontend connection
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allows all origins for local development
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Available Groq models list
AVAILABLE_MODELS = [
    {
        "id": "llama-3.3-70b-versatile",
        "name": "Llama 3.3 70B Versatile",
        "provider": "Meta",
        "context_window": 128000,
        "description": "Most capable state-of-the-art open model from Meta",
        "default": True
    },
    {
        "id": "llama-3.1-8b-instant",
        "name": "Llama 3.1 8B Instant",
        "provider": "Meta",
        "context_window": 128000,
        "description": "Ultra-fast response time for lightweight tasks",
        "default": False
    },
    {
        "id": "openai/gpt-oss-120b",
        "name": "GPT OSS 120B",
        "provider": "OpenAI",
        "context_window": 131072,
        "description": "High performance open-weights model by OpenAI",
        "default": False
    },
    {
        "id": "qwen/qwen3.6-27b",
        "name": "Qwen 3.6 27B",
        "provider": "Alibaba Cloud",
        "context_window": 131072,
        "description": "Advanced multimodal & reasoning model from Qwen",
        "default": False
    },
    {
        "id": "groq/compound-mini",
        "name": "Compound Mini",
        "provider": "Groq",
        "context_window": 131072,
        "description": "Fast compound agentic model by Groq",
        "default": False
    }
]

class Message(BaseModel):
    role: str = Field(..., description="Role of the speaker: system, user, or assistant")
    content: str = Field(..., description="Content of the message")

class ChatRequest(BaseModel):
    messages: List[Message]
    model: Optional[str] = "llama-3.3-70b-versatile"
    temperature: Optional[float] = Field(0.7, ge=0.0, le=2.0)
    max_tokens: Optional[int] = Field(4096, ge=1, le=8192)
    stream: Optional[bool] = True

def get_groq_client():
    load_dotenv(override=True)
    api_key = os.getenv("GROQ_API_KEY", "").strip()
    if not api_key or api_key == "your_groq_api_key_here":
        raise HTTPException(
            status_code=400,
            detail="GROQ_API_KEY is not configured. Please set your Groq API key in Backend/.env"
        )
    try:
        from groq import Groq
        return Groq(api_key=api_key)
    except ImportError:
        raise HTTPException(
            status_code=500,
            detail="The 'groq' python package is not installed. Run 'pip install groq' in the Backend directory."
        )

@app.get("/")
def read_root():
    return {
        "status": "online",
        "service": "Groq Chatbot API",
        "documentation": "/docs"
    }

@app.get("/api/health")
def health_check():
    load_dotenv(override=True)
    api_key = os.getenv("GROQ_API_KEY", "").strip()
    configured = bool(api_key and api_key != "your_groq_api_key_here")
    return {
        "status": "healthy",
        "api_key_configured": configured,
        "available_models_count": len(AVAILABLE_MODELS)
    }

@app.get("/api/models")
def list_models():
    return {"models": AVAILABLE_MODELS}

@app.post("/api/chat")
async def chat_endpoint(request: ChatRequest, authorization: Optional[str] = Header(None)):
    client = get_groq_client()
    
    formatted_messages = [{"role": msg.role, "content": msg.content} for msg in request.messages]
    selected_model = request.model or "llama-3.3-70b-versatile"
    
    try:
        if request.stream:
            def generate_stream():
                try:
                    response_stream = client.chat.completions.create(
                        model=selected_model,
                        messages=formatted_messages,
                        temperature=request.temperature,
                        max_tokens=request.max_tokens,
                        stream=True
                    )
                    for chunk in response_stream:
                        delta_content = chunk.choices[0].delta.content if chunk.choices and chunk.choices[0].delta else None
                        if delta_content:
                            data = json.dumps({"content": delta_content})
                            yield f"data: {data}\n\n"
                    yield "data: [DONE]\n\n"
                except Exception as stream_err:
                    error_data = json.dumps({"error": str(stream_err)})
                    yield f"data: {error_data}\n\n"
            
            return StreamingResponse(generate_stream(), media_type="text/event-stream")
        else:
            response = client.chat.completions.create(
                model=selected_model,
                messages=formatted_messages,
                temperature=request.temperature,
                max_tokens=request.max_tokens,
                stream=False
            )
            reply = response.choices[0].message.content
            return {
                "role": "assistant",
                "content": reply,
                "model": selected_model,
                "usage": {
                    "prompt_tokens": response.usage.prompt_tokens if hasattr(response, 'usage') else 0,
                    "completion_tokens": response.usage.completion_tokens if hasattr(response, 'usage') else 0,
                }
            }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Groq API Error: {str(e)}")

if __name__ == "__main__":
    import uvicorn
    import sys
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    host = os.getenv("HOST", "127.0.0.1")
    port = int(os.getenv("CHAT_PORT", os.getenv("PORT", "8000")))
    print(f"Starting Groq Chatbot Server on http://{host}:{port}")
    uvicorn.run("system:app", host=host, port=port, reload=True)

