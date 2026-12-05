from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from typing import Optional

app = FastAPI(
    title="ScoreHub AI",
    description="Football Computer Vision and Match Analysis",
    version="1.1.0"
)

class MatchAnalysis(BaseModel):
    match_id: int
    team_id: int
    event_type: str
    player_name: Optional[str] = ""
    minute: int = 0
    seconds: int = 0
    confidence: float = 0.0

@app.get("/")
def home():
    return {
        "app": "ScoreHub AI",
        "status": "online",
        "modules": [
            "Ball Detection",
            "Player Detection",
            "Player Tracking",
            "Match Event Detection",
            "Match Statistics"
        ]
    }

@app.get("/health")
def health():
    return {"status": "healthy"}

@app.post("/analyze")
def analyze(data: MatchAnalysis):
    valid_events = [
        "goal", "shot", "shot_on", "shot_off",
        "corner", "foul", "offside", "yellow",
        "red", "big_chance", "xg"
    ]

    if data.event_type not in valid_events:
        raise HTTPException(400, "Invalid event type")

    if not 0 <= data.confidence <= 1:
        raise HTTPException(400, "Invalid confidence")

    return {
        "status": "received",
        "match_id": data.match_id,
        "event": data.model_dump()
    }
