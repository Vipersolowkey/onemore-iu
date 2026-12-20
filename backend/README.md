# ONE MORE: backend

FastAPI và solver. Chưa có code.

- API phải theo [docs/API_CONTRACT.md](../docs/API_CONTRACT.md). Dev server của frontend chuyển `/api` tới `http://127.0.0.1:8000`.
- Solver phải chạy được offline bằng dòng lệnh, không cần bật server: đọc JSON đầu vào, ghi `placements.json`. Server chỉ gọi solver.

Gợi ý cấu trúc:

```
backend/
  app/       FastAPI: route, job, lưu file
  solver/    thuật toán xếp và kiểm tra hình học, có CLI
  tests/
```

Thử frontend với backend thật: đặt `VITE_API_MODE=http` trong `frontend/.env.local`.
