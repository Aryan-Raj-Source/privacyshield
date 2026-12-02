import logging
import os
from flask import Flask, jsonify, request
from flask_cors import CORS
from pydantic import ValidationError
from dotenv import load_dotenv

from schemas import ComputeRequest, ClassifyRequest, FORBIDDEN_SENSITIVE_KEYS
from compute_service import execute_remote_compute, execute_remote_classify
from metrics_store import MetricsStore

load_dotenv()

# Configure safe logging: never log request bodies
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
)
logger = logging.getLogger("privacyshield.api")


def create_app(test_config: dict | None = None) -> Flask:
    app = Flask(__name__)
    max_bytes = int(os.getenv("MAX_PAYLOAD_BYTES", "16384"))
    app.config["MAX_CONTENT_LENGTH"] = max_bytes

    if test_config:
        app.config.update(test_config)

    env_origins = os.getenv("CORS_ORIGINS", "").strip()
    if env_origins:
        allowed_origins = [o.strip() for o in env_origins.split(",") if o.strip()]
    elif os.getenv("VERCEL_URL"):
        allowed_origins = [f"https://{os.getenv('VERCEL_URL').strip()}"]
    else:
        allowed_origins = ["http://localhost:5173", "http://127.0.0.1:5173"]
    CORS(app, resources={r"/api/*": {"origins": allowed_origins}})

    metrics = MetricsStore()
    app.config["METRICS_STORE"] = metrics

    @app.after_request
    def add_security_headers(response):
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Cache-Control"] = "no-store"
        return response

    @app.errorhandler(413)
    def handle_payload_too_large(_err):
        metrics.record_rejected()
        return jsonify({"error": "Payload exceeds maximum allowed size.", "code": "PAYLOAD_TOO_LARGE"}), 413

    @app.errorhandler(404)
    def handle_not_found(_err):
        return jsonify({"error": "Endpoint not found.", "code": "NOT_FOUND"}), 404

    @app.errorhandler(405)
    def handle_method_not_allowed(_err):
        return jsonify({"error": "Method not allowed.", "code": "METHOD_NOT_ALLOWED"}), 405

    @app.get("/")
    def index():
        return jsonify(
            {
                "service": "PrivacyShield Backend API",
                "status": "running",
                "frontend_dev_url": "http://localhost:5173",
                "endpoints": ["/api/health", "/api/metrics", "/api/compute", "/api/classify"],
            }
        ), 200

    @app.get("/api/health")
    def health():
        return jsonify(
            {
                "status": "healthy",
                "service": "privacyshield-backend",
                "zero_raw_pii_policy": True,
            }
        ), 200

    @app.get("/api/metrics")
    def get_metrics():
        return jsonify(metrics.snapshot()), 200

    def _contains_forbidden_keys(obj: object) -> list[str]:
        found: list[str] = []
        if isinstance(obj, dict):
            for k, v in obj.items():
                if str(k).lower() in FORBIDDEN_SENSITIVE_KEYS:
                    found.append(str(k))
                found.extend(_contains_forbidden_keys(v))
        elif isinstance(obj, list):
            for item in obj:
                found.extend(_contains_forbidden_keys(item))
        return found

    @app.post("/api/compute")
    def compute():
        if not request.is_json:
            metrics.record_rejected()
            return jsonify({"error": "Content-Type must be application/json.", "code": "INVALID_CONTENT_TYPE"}), 400

        payload = request.get_json(silent=True)
        if not isinstance(payload, dict) or not payload:
            metrics.record_rejected()
            return jsonify({"error": "Malformed or empty JSON payload.", "code": "MALFORMED_PAYLOAD"}), 400

        forbidden = _contains_forbidden_keys(payload)
        if forbidden:
            metrics.record_rejected()
            logger.warning("Rejected /api/compute request due to forbidden sensitive field keys.")
            return jsonify(
                {
                    "error": "Raw sensitive fields are rejected by the zero-trust backend.",
                    "code": "SENSITIVE_FIELD_REJECTED",
                    "rejected_fields": sorted(set(forbidden)),
                }
            ), 422

        try:
            validated = ComputeRequest.model_validate(payload)
        except ValidationError as exc:
            metrics.record_rejected()
            logger.warning("Validation failed on /api/compute (details redacted).")
            return jsonify(
                {
                    "error": "Payload validation failed.",
                    "code": "VALIDATION_ERROR",
                    "details": [
                        {"loc": ".".join(str(x) for x in e["loc"]), "msg": e["msg"]}
                        for e in exc.errors()
                    ],
                }
            ), 422

        result = execute_remote_compute(validated)
        metrics.record_compute(validated.task_id)
        logger.info("Executed remote compute task=%s mode=%s", validated.task_id, validated.execution_mode)
        return jsonify(result), 200

    @app.post("/api/classify")
    def classify():
        if not request.is_json:
            metrics.record_rejected()
            return jsonify({"error": "Content-Type must be application/json.", "code": "INVALID_CONTENT_TYPE"}), 400

        payload = request.get_json(silent=True)
        if not isinstance(payload, dict) or not payload:
            metrics.record_rejected()
            return jsonify({"error": "Malformed or empty JSON payload.", "code": "MALFORMED_PAYLOAD"}), 400

        try:
            validated = ClassifyRequest.model_validate(payload)
        except ValidationError as exc:
            metrics.record_rejected()
            return jsonify(
                {
                    "error": "Classification metadata validation failed.",
                    "code": "VALIDATION_ERROR",
                    "details": [
                        {"loc": ".".join(str(x) for x in e["loc"]), "msg": e["msg"]}
                        for e in exc.errors()
                    ],
                }
            ), 422

        result = execute_remote_classify(validated)
        metrics.record_classify()
        logger.info("Executed metadata classification for %d fields", len(validated.fields))
        return jsonify(result), 200

    return app


app = create_app()

if __name__ == "__main__":
    port = int(os.getenv("FLASK_PORT", "5000"))
    debug = os.getenv("FLASK_ENV", "development") == "development"
    app.run(host="0.0.0.0", port=port, debug=debug)
