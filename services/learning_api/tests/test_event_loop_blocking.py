"""Keep blocking database and network calls off the API's single event loop (security review M4).

FastAPI runs a plain ``def`` route in its worker threads but an ``async def`` route on the event
loop every request shares, so one slow synchronous psycopg or urlopen call inside an ``async def``
route stalls the whole API. Routes stay plain ``def`` unless they truly need ``await``; the few
async ones are listed below with the reason they are safe.
"""

from __future__ import annotations

import ast
from pathlib import Path

SOURCE = Path(__file__).resolve().parents[1] / "src" / "learning_api"
ROUTE_METHODS = {"get", "post", "put", "patch", "delete", "api_route", "websocket"}

# file:function -> why it may stay async. Anything new here needs a reason.
ASYNC_ROUTES_ALLOWED = {
    # Middleware: sets the request id and size limit, then awaits the route.
    "main.py:request_context": "awaits the route; no I/O of its own",
    # Builds a response from settings only.
    "main.py:health": "no I/O",
    # Exception handlers format an error body only.
    "main.py:content_error": "no I/O",
    "main.py:http_exception": "no I/O",
    "main.py:validation_exception": "no I/O",
    "main.py:unexpected_exception": "no I/O",
    "main.py:error_contract": "no I/O",
    "main.py:unexpected_error_contract": "no I/O",
    # Awaits the Gemini probe, which runs its HTTP call with asyncio.to_thread; no database.
    "routers/tutor_evaluation.py:check_connection": "network call already in a thread",
}

# Names that mean a synchronous database, file or network call when called directly.
BLOCKING_HINTS = ("repository", "service", "_connect", "connect", "urlopen", "open", "execute")


def _is_route(decorator: ast.expr) -> bool:
    target = decorator.func if isinstance(decorator, ast.Call) else decorator
    if isinstance(target, ast.Attribute):
        return target.attr in ROUTE_METHODS or target.attr in {"exception_handler", "middleware"}
    return False


def _async_routes():
    for path in sorted(SOURCE.rglob("*.py")):
        tree = ast.parse(path.read_text(), filename=str(path))
        for node in ast.walk(tree):
            if isinstance(node, ast.AsyncFunctionDef) and any(map(_is_route, node.decorator_list)):
                yield f"{path.relative_to(SOURCE).as_posix()}:{node.name}", node


def _blocking_calls(node: ast.AsyncFunctionDef) -> list[str]:
    awaited = {id(n.value) for n in ast.walk(node) if isinstance(n, ast.Await)}
    found = []
    for call in ast.walk(node):
        if not isinstance(call, ast.Call) or id(call) in awaited:
            continue
        name = ast.unparse(call.func)
        if any(hint in name.lower() for hint in BLOCKING_HINTS):
            found.append(name)
    return found


def test_async_routes_are_only_the_reviewed_non_blocking_ones():
    unexpected = sorted(key for key, _ in _async_routes() if key not in ASYNC_ROUTES_ALLOWED)
    assert not unexpected, (
        "These async def routes run on the event loop. Make them plain def (FastAPI runs them in "
        "its threadpool) or, if they must await, move blocking calls into run_in_threadpool / "
        f"asyncio.to_thread and add them to ASYNC_ROUTES_ALLOWED with a reason: {unexpected}"
    )


def test_no_async_route_calls_a_repository_or_service_directly():
    offenders = {key: calls for key, node in _async_routes() if (calls := _blocking_calls(node))}
    assert not offenders, f"Blocking calls on the event loop: {offenders}"


def test_allow_list_has_no_stale_entries():
    present = {key for key, _ in _async_routes()}
    stale = sorted(set(ASYNC_ROUTES_ALLOWED) - present)
    assert not stale, f"Remove routes that are no longer async: {stale}"
