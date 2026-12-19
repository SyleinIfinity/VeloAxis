from urllib.error import URLError
from urllib.request import urlopen

try:
    with urlopen("http://127.0.0.1:8000/api/v1/health/ready", timeout=8) as response:
        print(response.read().decode())
except URLError as error:
    raise SystemExit(f"Database readiness failed: {error.reason}") from None
