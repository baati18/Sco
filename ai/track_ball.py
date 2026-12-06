from pathlib import Path
from ultralytics import YOLO
import json

MODEL = "yolo11n.pt"
FRAMES_DIR = Path("ai/game-frames")
OUTPUT_DIR = Path("ai/results/ball-tracking")
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

model = YOLO(MODEL)
frames = sorted(FRAMES_DIR.glob("*.jpg"))

if not frames:
    raise SystemExit("ERROR: No frames found!")

tracking_results = []

for frame_number, frame in enumerate(frames, start=1):
    result = model.track(
        source=str(frame),
        persist=True,
        tracker="bytetrack.yaml",
        classes=[32],
        conf=0.10,
        verbose=False
    )[0]

    balls = []

    if result.boxes is not None and result.boxes.id is not None:
        for box, track_id in zip(
            result.boxes,
            result.boxes.id.tolist()
        ):
            x1, y1, x2, y2 = box.xyxy[0].tolist()

            balls.append({
                "track_id": int(track_id),
                "confidence": round(float(box.conf[0]), 4),
                "center_x": round((x1 + x2) / 2, 2),
                "center_y": round((y1 + y2) / 2, 2),
                "bbox": [
                    round(x1, 2),
                    round(y1, 2),
                    round(x2, 2),
                    round(y2, 2)
                ]
            })

    tracking_results.append({
        "frame": frame.name,
        "frame_number": frame_number,
        "balls": balls
    })

    result.save(filename=str(OUTPUT_DIR / frame.name))

report = {
    "project": "ScoreHub AI",
    "tracking_algorithm": "ByteTrack",
    "model": MODEL,
    "total_frames": len(frames),
    "frames_with_ball": sum(
        1 for item in tracking_results if item["balls"]
    ),
    "tracking": tracking_results
}

with open(OUTPUT_DIR / "tracking.json", "w") as file:
    json.dump(report, file, indent=2)

print(json.dumps({
    "total_frames": report["total_frames"],
    "frames_with_ball": report["frames_with_ball"],
    "tracking_file": str(OUTPUT_DIR / "tracking.json")
}, indent=2))
