# Ollama trên Cloud Run

## Shared dev

| Thành phần | Giá trị |
|---|---|
| Project GCP | `project-84b5210a-eac2-48b6-a76` |
| Service / vùng | `veloaxis-ai-dev` / `asia-southeast1` |
| URL API | `https://veloaxis-ai-dev-375864115023.asia-southeast1.run.app` |
| Model gọi qua API | `veloaxis-ai:latest` |
| Model trong image | `qwen3:4b-instruct-2507-q4_K_M` |
| Cloud Build trigger | `deploy-veloaxis-ai-dev` (Manual) |
| Service account chạy Cloud Build | `veloaxis-build-dev@project-84b5210a-eac2-48b6-a76.iam.gserviceaccount.com` |

Cloud Run yêu cầu xác thực. Tài khoản Google dùng để kiểm tra hoặc danh tính runtime của FastAPI cần quyền `roles/run.invoker` trên `veloaxis-ai-dev`. FastAPI gửi Google-signed ID token với audience là URL gốc của service trong header `Authorization: Bearer …`. Service account Cloud Build dùng để build và deploy. Danh tính runtime của FastAPI và quyền gọi service cần được xác nhận khi tích hợp.

## Cấu hình Backend

Đặt hai biến sau trong `backend/.env` để dùng khi tích hợp Ollama client:

```dotenv
OLLAMA_URL=https://veloaxis-ai-dev-375864115023.asia-southeast1.run.app
OLLAMA_MODEL=veloaxis-ai:latest
```

Backend lấy ID token từ danh tính runtime khi gọi Cloud Run. Cloud Build identity được cấu hình trong trigger.

## Smoke test trên Cloud Shell

```bash
OLLAMA_URL='https://veloaxis-ai-dev-375864115023.asia-southeast1.run.app'
OLLAMA_ID_TOKEN=$(gcloud auth print-identity-token)

curl -fsS --max-time 60 \
  -H "Authorization: Bearer $OLLAMA_ID_TOKEN" \
  "$OLLAMA_URL/api/tags"

curl -fsS --max-time 190 \
  -H "Authorization: Bearer $OLLAMA_ID_TOKEN" \
  -H 'Content-Type: application/json' \
  --data '{"model":"veloaxis-ai:latest","messages":[{"role":"user","content":"Trả lời bằng tiếng Việt trong một câu: Xe đạp địa hình phù hợp với loại đường nào?"}],"stream":false,"options":{"num_ctx":4096,"num_predict":128}}' \
  "$OLLAMA_URL/api/chat"
```

`/api/tags` phải liệt kê model Instruct và alias `veloaxis-ai:latest`. `/api/chat` phải trả HTTP 200, `done: true` và câu tiếng Việt trong `message.content`. Dùng lại cùng prompt và số token tối đa để so sánh thời gian nạp model, tổng thời gian và token/giây giữa các revision.

## Triển khai và benchmark

- Chạy trigger Manual từ commit đã có trên GitHub. [Pipeline](cloudbuild.yaml) build image có sẵn model, push lên Artifact Registry rồi deploy revision mới đến Cloud Run.
- Pipeline hiện áp cấu hình 2 vCPU / 6 GiB, concurrency 1, min 0, max 1 và timeout 180 giây. Nếu chỉnh tài nguyên trong Console để benchmark, kiểm tra **Revision History** trước khi đo. Lần chạy trigger kế tiếp sẽ áp lại cấu hình pipeline.
- Bài test tiếng Việt ở 2 vCPU / 6 GiB trả lời trong khoảng 79 giây khi nạp model và 22 giây khi model đã nạp. Sau lần nâng tài nguyên trên Console, hai lượt đã nạp model mất khoảng 17–18 giây. Đây là số đo cho một prompt ngắn.

[Xác thực khi gọi Cloud Run](https://docs.cloud.google.com/run/docs/authenticating/service-to-service)
