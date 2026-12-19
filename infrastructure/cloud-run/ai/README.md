# Ollama trên Cloud Run

Dùng cấu hình Cloud Build tại đây sau khi chọn image Ollama cố định, xác minh artifact Qwen3 và cấp IAM cho service dùng inference. Cấu hình CPU và RAM phục vụ benchmark.

Đặt `OLLAMA_URL` để chạy `scripts/smoke-test.sh` và `scripts/benchmark.py`. Nếu service yêu cầu IAM, cung cấp ID token qua `OLLAMA_ID_TOKEN`. Benchmark dùng câu hỏi mẫu.
