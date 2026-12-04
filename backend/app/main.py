"""Velxio Multi-User Backend Application."""

import logging
import sys
import asyncio
from contextlib import asynccontextmanager

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")

# On Windows, asyncio defaults to SelectorEventLoop which does NOT support
# create_subprocess_exec (raises NotImplementedError). Force ProactorEventLoop.
if sys.platform == "win32":
    asyncio.set_event_loop_policy(asyncio.WindowsProactorEventLoopPolicy())

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.routes import auth, projects, classroom
from app.core.config import get_settings
from app.core.hooks import run_lifespan_startup
from app.database.session import init_db, close_db

logger = logging.getLogger(__name__)


def _asyncio_exception_handler(loop: asyncio.AbstractEventLoop, context: dict) -> None:
    """Prevent unhandled asyncio task exceptions from killing the uvicorn process."""
    exc = context.get("exception")
    msg = context.get("message", "")
    if exc is not None:
        logger.error("Unhandled asyncio task exception (swallowed): %s — %r", msg, exc)
    else:
        loop.default_exception_handler(context)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Application lifespan handler."""
    asyncio.get_event_loop().set_exception_handler(_asyncio_exception_handler)

    # Initialize database
    await init_db()

    # Run any registered startup hooks
    await run_lifespan_startup()

    yield

    # Cleanup
    await close_db()


settings = get_settings()

app = FastAPI(
    title="Velxio Multi-User API",
    description="Collaborative electronic circuit simulation platform",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/api/docs",
    redoc_url="/api/redoc",
    openapi_url="/api/openapi.json",
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=settings.cors_allow_credentials,
    allow_methods=settings.cors_allow_methods,
    allow_headers=settings.cors_allow_headers,
)

# Include routers
app.include_router(auth.router, prefix="/api/auth", tags=["authentication"])
app.include_router(projects.router, prefix="/api/projects", tags=["projects"])
app.include_router(classroom.router, prefix="/api/classrooms", tags=["classrooms"])

# Health check endpoints
@app.get("/")
def root():
    return {
        "message": "Velxio Multi-User API",
        "version": "1.0.0",
        "docs": "/api/docs",
    }


@app.get("/health")
def health_check():
    return {"status": "healthy"}


@app.get("/health/db")
async def health_db():
    """Database health check."""
    from app.database.session import get_engine
    from sqlalchemy import text

    try:
        engine = get_engine()
        async with engine.begin() as conn:
            await conn.execute(text("SELECT 1"))
        return {"status": "healthy", "database": "connected"}
    except Exception as e:
        logger.error("Database health check failed: %s", e)
        return JSONResponse(
            status_code=503,
            content={"status": "unhealthy", "database": "disconnected", "error": str(e)},
        )