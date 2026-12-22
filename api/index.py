"""Vercel Python Serverless entrypoint exporting the FastAPI ASGI app."""

from backend.main import app

__all__ = ["app"]
