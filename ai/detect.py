from pathlib import Path
from ultralytics import YOLO
import json

MODEL = "yolo11n.pt"
FRAMES_DIR = Path("ai/game-frames")
RESULTS_DIR = Path("ai/results")
JSON_FILE = RESULTS_DIR / "detections.json"
CONFIDENCE = 0.20

RESULTS_DIR.mkdir(parents=True, exist_ok=True)

model = YOLO(MODEL)
frames = sorted(FRAMES_DIR.glob("*.jpg"))

if not frames:
    raise SystemExit("ERROR: No frames found!")

all_results = []
total_players = 0
total_balls = 0
frames_with_ball = 0

for frame in frames:
    prediction = model.predict(
        source=str(frame),
        conf=CONFIDENCE,
        verbose=False
    )[0]

    players = 0
    balls = 0
    detections = []

    for box in prediction.boxes:
        class_id = int(box.cls[0])

        if class_id not in (0, 32):
            continue

        confidence = round(float(box.conf[0]), 4)
        bbox = [round(float(v), 2) for v in box.xyxy[0].tolist()]

        if class_id == 0:
            class_name = "player"
            players += 1
        else:
            class_name = "ball"
            balls += 1

        detections.append({
            "class": class_name,
            "confidence": confidence,
            "bbox": bbox
        })

    total_players += players
    total_balls += balls

    if balls > 0:
        frames_with_ball += 1

    all_results.append({
        "frame": frame.name,
        "players": players,
        "balls": balls,
        "detections": detections
    })

    prediction.save(filename=str(RESULTS_DIR / frame.name))

report = {
    "project": "ScoreHub AI",
    "model": MODEL,
    "confidence_threshold": CONFIDENCE,
    "summary": {
        "total_frames": len(frames),
        "total_players_detected": total_players,
        "total_balls_detected": total_balls,
        "frames_with_ball": frames_with_ball
    },
    "frames": all_results
}

with JSON_FILE.open("w", encoding="utf-8") as file:
    json.dump(report, file, indent=2, ensure_ascii=False)

print(json.dumps(report["summary"], indent=2))
print(f"\nFull results saved to: {JSON_FILE}")
