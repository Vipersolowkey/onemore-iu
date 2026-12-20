"""API v1 của ONE MORE. Chạy: uvicorn app.main:app --port 8000"""
import os
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse

from .jobs import BACKEND_DIR, JobStore
from .schemas import JobRequest
from .remnants import remnant_router


def create_app(data_dir: Path | None = None, solver_cmd: str | None = None) -> FastAPI:
    app = FastAPI(title="ONE MORE API")
    # Khi dev, Vite chuyển tiếp /api nên không cần CORS; dùng khi web gọi thẳng.
    app.add_middleware(
        CORSMiddleware,
        allow_origins=os.getenv(
            "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
        ).split(","),
        allow_methods=["GET", "POST", "PATCH"],
        allow_headers=["*"],
    )
    store = JobStore(
        data_dir or Path(os.getenv("DATA_DIR", BACKEND_DIR / "data")),
        solver_cmd or os.getenv("SOLVER_CMD"),
    )

    app.include_router(remnant_router(store.root / "remnants.sqlite3"))

    @app.exception_handler(RequestValidationError)
    async def invalid_input(request: Request, exc: RequestValidationError):
        # detail là một chuỗi để web hiện nguyên văn.
        detail = "; ".join(
            f"{'.'.join(str(part) for part in e['loc'])}: {e['msg']}" for e in exc.errors()[:5]
        )
        return JSONResponse({"detail": detail}, status_code=422)

    def find(job_id: str) -> dict:
        job = store.get(job_id)
        if job is None:
            raise HTTPException(404, "Không tìm thấy job")
        return job

    @app.get("/api/v1/health")
    def health():
        return {"status": "ok", "solver_version": store.solver_version}

    @app.post("/api/v1/jobs", status_code=201)
    def create_job(body: JobRequest):
        return store.create(body)

    @app.get("/api/v1/jobs")
    def list_jobs():
        return store.list()

    @app.get("/api/v1/jobs/{job_id}")
    def get_job(job_id: str):
        return find(job_id)

    @app.get("/api/v1/jobs/{job_id}/placements")
    def get_placements(job_id: str):
        status = find(job_id)["status"]
        if status != "succeeded":
            raise HTTPException(409, f"Job chưa có kết quả (status: {status})")
        return FileResponse(
            store.placements_path(job_id),
            media_type="application/json",
            filename="placements.json",
        )

    return app


app = create_app()
