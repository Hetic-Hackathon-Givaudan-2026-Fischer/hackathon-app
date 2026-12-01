import json
import logging

import pytest

from app.api.middleware import request_id_from
from app.core.logging import JsonFormatter, request_id_var


def scope(request_id: str) -> dict:
    return {"type": "http", "headers": [(b"x-request-id", request_id.encode())]}


def test_valid_incoming_request_id_is_kept() -> None:
    assert request_id_from(scope("abc-123")) == "abc-123"


@pytest.mark.parametrize("bad", ["", "a" * 65, "<script>", "id avec espaces"])
def test_invalid_incoming_request_id_is_replaced(bad: str) -> None:
    generated = request_id_from(scope(bad))

    assert generated != bad
    assert len(generated) == 32


def test_json_formatter_adds_request_id_and_extras() -> None:
    record = logging.LogRecord("app", logging.INFO, "", 1, "GET %s", ("/x",), None)
    record.status = 200
    token = request_id_var.set("req-42")
    try:
        entry = json.loads(JsonFormatter().format(record))
    finally:
        request_id_var.reset(token)

    assert entry["message"] == "GET /x"
    assert (entry["request_id"], entry["status"], entry["level"]) == (
        "req-42",
        200,
        "INFO",
    )
