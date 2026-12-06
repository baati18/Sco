from pathlib import Path
from ultralytics import YOLO
import json

model = YOLO("yolo11n.pt")
frames = sorted(Path("ai/game-frames").glob("*.jpg"))

results = []

for frame in frames:
    prediction = model.predict(
        source=str(frame),
        conf=0.20,
        verbose=False
    )[0]

    counts = {"players": 0, "balls": 0}

    for box in prediction.boxes:
        class_id = int(box.cls[0])

        if class_id == 0:
            counts["players"] += 1
        elif class_id == 32:
            counts["balls"] += 1

    results.append({
        "frame": frame.name,
        **counts
    })

    prediction.save(
        filename=f"ai/results/{frame.name}"
    )

print(json.dumps(results, indent=2))
