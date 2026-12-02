from threading import Lock
from time import time


class MetricsStore:
    """In-memory aggregate-only metrics store. Never stores user payloads or PII."""

    def __init__(self) -> None:
        self._lock = Lock()
        self._started_at = time()
        self._total_requests = 0
        self._compute_requests = 0
        self._classify_requests = 0
        self._rejected_requests = 0
        self._task_counts: dict[str, int] = {}

    def record_compute(self, task_id: str) -> None:
        with self._lock:
            self._total_requests += 1
            self._compute_requests += 1
            self._task_counts[task_id] = self._task_counts.get(task_id, 0) + 1

    def record_classify(self) -> None:
        with self._lock:
            self._total_requests += 1
            self._classify_requests += 1

    def record_rejected(self) -> None:
        with self._lock:
            self._total_requests += 1
            self._rejected_requests += 1

    def snapshot(self) -> dict:
        with self._lock:
            return {
                "uptime_seconds": round(time() - self._started_at, 2),
                "total_requests": self._total_requests,
                "compute_requests": self._compute_requests,
                "classify_requests": self._classify_requests,
                "rejected_requests": self._rejected_requests,
                "task_counts": dict(self._task_counts),
                "pii_retained": False,
                "scope": "instance_ephemeral",
                "note": "In-memory per-instance counters; resets on serverless cold start.",
            }
