# ONE MORE

Giác sơ đồ cắt vải cho IT Hackathon 2026: xếp được nhiều bộ rập hoàn chỉnh nhất trên tấm vải 6000 × 1500 mm.

```
frontend/   web React + TypeScript + Vite
backend/    FastAPI và solver
docs/       tài liệu dùng chung, gồm hợp đồng API giữa hai bên
.github/    CI
```

## Chạy

Frontend cần Node 22 trở lên. Không cần backend, mặc định chạy giả lập.

```bash
cd frontend
npm install
cp .env.example .env.local   # chỉ lần đầu
npm run dev                  # http://localhost:5173
```

Trước khi push:

```bash
npm run format:check && npm run lint && npm test && npm run build
```

Backend: xem [backend/README.md](backend/README.md).

## Làm việc chung

- Mỗi việc một nhánh (`feat/...`, `fix/...`), vào `main` qua pull request.
- Commit theo dạng `feat(frontend): ...`, `fix(backend): ...`, `docs: ...`.
- Đổi API thì sửa [docs/API_CONTRACT.md](docs/API_CONTRACT.md) trước, rồi mới sửa code hai bên.
- Frontend chỉ sửa trong `frontend/`, backend chỉ sửa trong `backend/`.
