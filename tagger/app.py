import os
import subprocess
import tempfile
from pathlib import Path

import numpy as np
import pyloudnorm as pyln
import soundfile as sf
from fastapi import FastAPI, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel

AUDIO_ROOT = Path(os.environ.get("AUDIO_ROOT", "/data/recordings")).resolve()
TARGET_LUFS = float(os.environ.get("TARGET_LUFS", "-16"))
SAMPLE_RATE = 32000
TAG_THRESHOLD = 0.18

TAG_CLASSES: dict[str, tuple[str, ...]] = {
    "traffic": (
        "Vehicle",
        "Car",
        "Bus",
        "Truck",
        "Motorcycle",
        "Traffic noise, roadway noise",
        "Accelerating, revving, vroom",
        "Idling",
        "Bicycle",
        "Skateboard",
    ),
    "train/tram": (
        "Rail transport",
        "Train",
        "Railroad car, train wagon",
        "Train whistle",
        "Train horn",
        "Railroad air horn",
        "Subway, metro, underground",
    ),
    "humans": (
        "Speech",
        "Male speech, man speaking",
        "Female speech, woman speaking",
        "Conversation",
        "Narration, monologue",
        "Crowd",
        "Hubbub, speech noise, speech babble",
        "Chatter",
        "Child speech, kid speaking",
        "Children playing",
        "Baby cry, infant cry",
        "Baby laughter",
        "Laughter",
        "Shout",
        "Whispering",
        "Footsteps",
        "Walk, footsteps",
        "Clapping",
        "Cheering",
        "Applause",
    ),
    "animals": (
        "Animal",
        "Bird",
        "Bird vocalization, bird call, bird song",
        "Crow",
        "Pigeon, dove",
        "Insect",
        "Cricket",
        "Dog",
        "Bark",
        "Cat",
        "Meow",
        "Frog",
        "Duck",
        "Goose",
    ),
    "aircraft": (
        "Aircraft",
        "Aircraft engine",
        "Fixed-wing aircraft, airplane",
        "Helicopter",
        "Propeller, airscrew",
    ),
    "boats": (
        "Boat, Water vehicle",
        "Ship",
        "Sailboat, sailing ship",
        "Rowboat, canoe, kayak",
        "Motorboat, speedboat",
    ),
    "wind": (
        "Wind",
        "Wind noise (microphone)",
    ),
    "rain": (
        "Rain",
        "Raindrop",
        "Thunder",
        "Rain on surface",
    ),
    "water": (
        "Water",
        "Stream",
        "Ocean",
        "Waves, surf",
        "Waterfall",
        "Gurgling",
        "Splash, splashing",
        "Drip",
    ),
    "bells": (
        "Bell",
        "Church bell",
        "Bicycle bell",
        "Jingle bell",
        "Chime",
        "Wind chime",
        "Change ringing (campanology)",
    ),
    "emergency": (
        "Siren",
        "Ambulance (siren)",
        "Police car (siren)",
        "Fire engine, fire truck (siren)",
        "Civil defense siren",
        "Alarm",
        "Air horn, truck horn",
    ),
    "vegetation": (
        "Rustling leaves",
    ),
    "construction": (
        "Jackhammer",
        "Drill",
        "Hammer",
        "Sawing",
        "Power tool",
        "Chainsaw",
    ),
    "music": (
        "Music",
        "Singing",
        "Musical instrument",
        "Guitar",
        "Piano",
        "Drum",
        "Choir",
        "Electronic music",
    ),
    "mechanical": (
        "Engine",
        "Light engine (high frequency)",
        "Medium engine (mid frequency)",
        "Heavy engine (low frequency)",
        "Machinery",
    ),
}

app = FastAPI()
tagger = None
label_index: dict[str, int] = {}


class AnalyzeRequest(BaseModel):
    filename: str


def load_tagger():
    global tagger, label_index
    from panns_inference import AudioTagging, labels

    tagger = AudioTagging(checkpoint_path=None, device="cpu")
    label_index = {name: i for i, name in enumerate(labels)}


@app.on_event("startup")
def startup():
    load_tagger()


@app.get("/health")
def health():
    return {"ok": tagger is not None}


def decode(path: Path) -> tuple[np.ndarray, int]:
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=True) as tmp:
        result = subprocess.run(
            [
                "ffmpeg",
                "-y",
                "-i",
                str(path),
                "-ac",
                "1",
                "-ar",
                str(SAMPLE_RATE),
                "-f",
                "wav",
                tmp.name,
            ],
            capture_output=True,
            text=True,
        )
        if result.returncode != 0:
            raise HTTPException(status_code=422, detail="Could not decode audio")
        audio, rate = sf.read(tmp.name, dtype="float32", always_2d=False)
    if audio.ndim > 1:
        audio = np.mean(audio, axis=1)
    return np.asarray(audio, dtype=np.float32), rate


def measure_loudness(audio: np.ndarray, rate: int) -> tuple[float | None, float]:
    meter = pyln.Meter(rate)
    if audio.shape[0] < rate // 4:
        return None, 1.0
    try:
        lufs = float(meter.integrated_loudness(audio))
    except Exception:
        return None, 1.0
    if not np.isfinite(lufs):
        return None, 1.0
    gain = 10 ** ((TARGET_LUFS - lufs) / 20)
    gain = float(np.clip(gain, 0.25, 4.0))
    return lufs, gain


def suggest_tags(audio: np.ndarray) -> list[str]:
    if tagger is None:
        return []
    clip = audio[None, :]
    scores, _ = tagger.inference(clip)
    scores = scores[0]
    found: list[str] = []
    for tag, classes in TAG_CLASSES.items():
        best = 0.0
        for name in classes:
            idx = label_index.get(name)
            if idx is None:
                continue
            best = max(best, float(scores[idx]))
        if best >= TAG_THRESHOLD:
            found.append(tag)
    return found


def resolve_audio(filename: str) -> Path:
    name = Path(filename).name
    path = (AUDIO_ROOT / name).resolve()
    if path.parent != AUDIO_ROOT or not path.is_file():
        raise HTTPException(status_code=404, detail="Audio file not found")
    return path


def transcode_m4a(path: Path) -> bytes:
    with tempfile.TemporaryDirectory() as folder:
        dest = Path(folder) / "play.m4a"
        result = subprocess.run(
            [
                "ffmpeg",
                "-y",
                "-i",
                str(path),
                "-vn",
                "-c:a",
                "aac",
                "-b:a",
                "128k",
                "-movflags",
                "+faststart",
                str(dest),
            ],
            capture_output=True,
        )
        if result.returncode != 0 or not dest.is_file():
            raise HTTPException(status_code=422, detail="Could not transcode audio")
        data = dest.read_bytes()
    if not data:
        raise HTTPException(status_code=422, detail="Could not transcode audio")
    return data


@app.post("/analyze")
def analyze(body: AnalyzeRequest):
    path = resolve_audio(body.filename)
    audio, rate = decode(path)
    lufs, gain = measure_loudness(audio, rate)
    tags = suggest_tags(audio)
    return {
        "tags": tags,
        "lufs": lufs,
        "playbackGain": gain,
    }


@app.post("/playback")
def playback(body: AnalyzeRequest):
    path = resolve_audio(body.filename)
    return Response(content=transcode_m4a(path), media_type="audio/mp4")
