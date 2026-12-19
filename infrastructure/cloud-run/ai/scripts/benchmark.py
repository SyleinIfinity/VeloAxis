import json
import os
import time
from urllib.request import Request, urlopen

url = os.environ["OLLAMA_URL"].rstrip("/") + "/api/generate"
headers = {"Content-Type": "application/json"}
if token := os.getenv("OLLAMA_ID_TOKEN"):
    headers["Authorization"] = f"Bearer {token}"
payload = {
    "model": "veloaxis-ai",
    "prompt": "Trả lời: VeloAxis",
    "stream": False,
    "think": False,
}
request = Request(url, json.dumps(payload).encode(), headers)
started = time.monotonic()
with urlopen(request, timeout=180) as response:
    data = json.load(response)
print(
    json.dumps(
        {
            "elapsed_seconds": round(time.monotonic() - started, 2),
            "output_tokens": data.get("eval_count"),
        }
    )
)
