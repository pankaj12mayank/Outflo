"""
Outflo - Persistent Local Mongo-Compatible Storage Engine (SQLite-backed).

Used automatically when `USE_LOCAL_DB=true` or when no external MongoDB server
is reachable in local/desktop (.exe) mode. Supports async Motor-compatible
collection, cursor, aggregation, and CRUD semantics with zero external services.
"""

from __future__ import annotations

import copy
import json
import os
import re
import sqlite3
import threading
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional, Tuple

from bson import ObjectId
from pymongo import ReturnDocument


def _default_db_path() -> Path:
    env_path = os.environ.get("OUTFLO_LOCAL_DB_PATH")
    if env_path:
        return Path(env_path)
    if os.name == "nt":
        base = os.environ.get("LOCALAPPDATA") or str(Path.home() / "AppData" / "Local")
        return Path(base) / "Outflo" / "outflo_local.db"
    return Path.home() / ".local" / "share" / "outflo" / "outflo_local.db"


def _encode(val: Any) -> Any:
    if isinstance(val, ObjectId):
        return {"$oid": str(val)}
    if isinstance(val, datetime):
        return {"$date": val.isoformat()}
    if isinstance(val, dict):
        return {k: _encode(v) for k, v in val.items()}
    if isinstance(val, list):
        return [_encode(v) for v in val]
    return val


def _decode(val: Any) -> Any:
    if isinstance(val, dict):
        if len(val) == 1 and "$oid" in val:
            return ObjectId(val["$oid"])
        if len(val) == 1 and "$date" in val:
            return datetime.fromisoformat(val["$date"])
        return {k: _decode(v) for k, v in val.items()}
    if isinstance(val, list):
        return [_decode(v) for v in val]
    return val


def _get_nested(doc: Dict[str, Any], path: str) -> Tuple[bool, Any]:
    cur: Any = doc
    for part in path.split("."):
        if isinstance(cur, dict) and part in cur:
            cur = cur[part]
        else:
            return False, None
    return True, cur


def _set_nested(doc: Dict[str, Any], path: str, value: Any) -> None:
    parts = path.split(".")
    cur = doc
    for part in parts[:-1]:
        if part not in cur or not isinstance(cur[part], dict):
            cur[part] = {}
        cur = cur[part]
    cur[parts[-1]] = value


def _unset_nested(doc: Dict[str, Any], path: str) -> None:
    parts = path.split(".")
    cur = doc
    for part in parts[:-1]:
        if not isinstance(cur, dict) or part not in cur:
            return
        cur = cur[part]
    if isinstance(cur, dict):
        cur.pop(parts[-1], None)


def _norm_cmp(val: Any) -> Any:
    if isinstance(val, ObjectId):
        return str(val)
    if isinstance(val, datetime):
        return val.isoformat()
    return val


def _match_field_expr(exists: bool, actual: Any, cond: Any) -> bool:
    if isinstance(cond, dict) and any(k.startswith("$") for k in cond):
        for op, target in cond.items():
            if op == "$exists":
                if bool(target) != exists:
                    return False
            elif op == "$eq":
                if not exists or _norm_cmp(actual) != _norm_cmp(target):
                    return False
            elif op == "$ne":
                if exists and _norm_cmp(actual) == _norm_cmp(target):
                    return False
            elif op == "$in":
                targets = [_norm_cmp(t) for t in (target or [])]
                if isinstance(actual, list):
                    if not any(_norm_cmp(a) in targets for a in actual):
                        return False
                elif not exists or _norm_cmp(actual) not in targets:
                    return False
            elif op == "$nin":
                targets = [_norm_cmp(t) for t in (target or [])]
                if isinstance(actual, list):
                    if any(_norm_cmp(a) in targets for a in actual):
                        return False
                elif exists and _norm_cmp(actual) in targets:
                    return False
            elif op in ("$gt", "$gte", "$lt", "$lte"):
                if not exists or actual is None:
                    return False
                a, b = _norm_cmp(actual), _norm_cmp(target)
                try:
                    if op == "$gt" and not (a > b):
                        return False
                    if op == "$gte" and not (a >= b):
                        return False
                    if op == "$lt" and not (a < b):
                        return False
                    if op == "$lte" and not (a <= b):
                        return False
                except TypeError:
                    return False
            elif op == "$regex":
                if not exists or actual is None:
                    return False
                flags = re.IGNORECASE if "i" in str(cond.get("$options", "")) else 0
                if not re.search(str(target), str(actual), flags):
                    return False
            elif op == "$options":
                continue
            elif op == "$not":
                if _match_field_expr(exists, actual, target):
                    return False
        return True

    if isinstance(actual, list) and not isinstance(cond, list):
        return any(_norm_cmp(item) == _norm_cmp(cond) for item in actual)
    if not exists:
        return cond is None
    return _norm_cmp(actual) == _norm_cmp(cond)


def matches_filter(doc: Dict[str, Any], flt: Optional[Dict[str, Any]]) -> bool:
    if not flt:
        return True
    for key, val in flt.items():
        if key == "$or":
            if not any(matches_filter(doc, sub) for sub in (val or [])):
                return False
        elif key == "$and":
            if not all(matches_filter(doc, sub) for sub in (val or [])):
                return False
        elif key == "$nor":
            if any(matches_filter(doc, sub) for sub in (val or [])):
                return False
        else:
            exists, actual = _get_nested(doc, key)
            if not _match_field_expr(exists, actual, val):
                return False
    return True


def apply_update(doc: Dict[str, Any], update: Dict[str, Any], is_insert: bool = False) -> Dict[str, Any]:
    out = copy.deepcopy(doc)
    has_ops = any(k.startswith("$") for k in update)
    if not has_ops:
        new_doc = copy.deepcopy(update)
        if "_id" not in new_doc and "_id" in out:
            new_doc["_id"] = out["_id"]
        return new_doc

    if "$set" in update:
        for k, v in update["$set"].items():
            _set_nested(out, k, copy.deepcopy(v))
    if "$setOnInsert" in update and is_insert:
        for k, v in update["$setOnInsert"].items():
            _set_nested(out, k, copy.deepcopy(v))
    if "$unset" in update:
        for k in update["$unset"]:
            _unset_nested(out, k)
    if "$inc" in update:
        for k, delta in update["$inc"].items():
            _, cur = _get_nested(out, k)
            _set_nested(out, k, (cur or 0) + delta)
    if "$push" in update:
        for k, val in update["$push"].items():
            _, cur = _get_nested(out, k)
            arr = list(cur) if isinstance(cur, list) else []
            if isinstance(val, dict) and "$each" in val:
                arr.extend(copy.deepcopy(val["$each"]))
            else:
                arr.append(copy.deepcopy(val))
            _set_nested(out, k, arr)
    if "$addToSet" in update:
        for k, val in update["$addToSet"].items():
            _, cur = _get_nested(out, k)
            arr = list(cur) if isinstance(cur, list) else []
            if val not in arr:
                arr.append(copy.deepcopy(val))
            _set_nested(out, k, arr)
    if "$pull" in update:
        for k, val in update["$pull"].items():
            _, cur = _get_nested(out, k)
            if isinstance(cur, list):
                if isinstance(val, dict):
                    arr = [item for item in cur if not (isinstance(item, dict) and matches_filter(item, val))]
                else:
                    arr = [item for item in cur if _norm_cmp(item) != _norm_cmp(val)]
                _set_nested(out, k, arr)
    return out


class InsertOneResult:
    def __init__(self, inserted_id: Any):
        self.inserted_id = inserted_id
        self.acknowledged = True


class InsertManyResult:
    def __init__(self, inserted_ids: List[Any]):
        self.inserted_ids = inserted_ids
        self.acknowledged = True


class UpdateResult:
    def __init__(self, matched_count: int, modified_count: int, upserted_id: Any = None):
        self.matched_count = matched_count
        self.modified_count = modified_count
        self.upserted_id = upserted_id
        self.acknowledged = True


class DeleteResult:
    def __init__(self, deleted_count: int):
        self.deleted_count = deleted_count
        self.acknowledged = True


class LocalCursor:
    def __init__(self, docs: List[Dict[str, Any]], projection: Optional[Dict[str, Any]] = None):
        self._docs = docs
        self._projection = projection
        self._sort_spec: List[Tuple[str, int]] = []
        self._skip = 0
        self._limit: Optional[int] = None
        self._iter_idx = 0

    def sort(self, key_or_list: Any, direction: Optional[int] = None) -> "LocalCursor":
        if isinstance(key_or_list, str):
            self._sort_spec = [(key_or_list, direction or 1)]
        elif isinstance(key_or_list, list):
            self._sort_spec = [(k, d) for k, d in key_or_list]
        return self

    def skip(self, count: int) -> "LocalCursor":
        self._skip = max(0, int(count))
        return self

    def limit(self, count: int) -> "LocalCursor":
        self._limit = int(count) if count and count > 0 else None
        return self

    def _materialize(self) -> List[Dict[str, Any]]:
        docs = list(self._docs)
        for field, direction in reversed(self._sort_spec):
            docs.sort(
                key=lambda d: (
                    _get_nested(d, field)[1] is None,
                    str(_norm_cmp(_get_nested(d, field)[1]) or ""),
                ),
                reverse=(direction < 0),
            )
        if self._skip:
            docs = docs[self._skip:]
        if self._limit is not None:
            docs = docs[: self._limit]
        if self._projection:
            docs = [_apply_projection(d, self._projection) for d in docs]
        return docs

    async def to_list(self, length: Optional[int] = None) -> List[Dict[str, Any]]:
        res = self._materialize()
        if length is not None and length >= 0:
            res = res[:length]
        return res

    def __aiter__(self):
        self._iter_docs = self._materialize()
        self._iter_idx = 0
        return self

    async def __anext__(self) -> Dict[str, Any]:
        if self._iter_idx >= len(self._iter_docs):
            raise StopAsyncIteration
        item = self._iter_docs[self._iter_idx]
        self._iter_idx += 1
        return item


def _apply_projection(doc: Dict[str, Any], proj: Optional[Dict[str, Any]]) -> Dict[str, Any]:
    if not proj:
        return doc
    includes = {k for k, v in proj.items() if v and k != "_id"}
    excludes = {k for k, v in proj.items() if not v}
    if includes:
        out = {k: v for k, v in doc.items() if k in includes or (k == "_id" and proj.get("_id", 1))}
        return out
    out = copy.deepcopy(doc)
    for k in excludes:
        out.pop(k, None)
    return out


class LocalCollection:
    def __init__(self, db: "LocalDatabase", name: str):
        self._db = db
        self.name = name

    def _load_all(self) -> List[Tuple[str, Dict[str, Any]]]:
        with self._db._lock:
            rows = self._db._conn.execute(
                "SELECT doc_id, data FROM documents WHERE collection = ? ORDER BY rowid ASC",
                (self.name,),
            ).fetchall()
        return [(r[0], _decode(json.loads(r[1]))) for r in rows]

    def _upsert_raw(self, doc_id: str, doc: Dict[str, Any]) -> None:
        payload = json.dumps(_encode(doc))
        with self._db._lock:
            self._db._conn.execute(
                "INSERT INTO documents (collection, doc_id, data) VALUES (?, ?, ?) "
                "ON CONFLICT(collection, doc_id) DO UPDATE SET data = excluded.data",
                (self.name, doc_id, payload),
            )
            self._db._conn.commit()

    def _delete_raw(self, doc_ids: Iterable[str]) -> int:
        ids = list(doc_ids)
        if not ids:
            return 0
        with self._db._lock:
            cur = self._db._conn.executemany(
                "DELETE FROM documents WHERE collection = ? AND doc_id = ?",
                [(self.name, did) for did in ids],
            )
            self._db._conn.commit()
            return cur.rowcount

    def find(self, flt: Optional[Dict[str, Any]] = None, projection: Optional[Dict[str, Any]] = None, **_kwargs: Any) -> LocalCursor:
        matched = [doc for _, doc in self._load_all() if matches_filter(doc, flt)]
        return LocalCursor(matched, projection=projection)

    async def find_one(self, flt: Optional[Dict[str, Any]] = None, projection: Optional[Dict[str, Any]] = None, sort: Optional[List[Tuple[str, int]]] = None, **_kwargs: Any) -> Optional[Dict[str, Any]]:
        matched = [doc for _, doc in self._load_all() if matches_filter(doc, flt)]
        if not matched:
            return None
        if sort:
            cur = LocalCursor(matched, projection=projection).sort(sort).limit(1)
            items = await cur.to_list(1)
            return items[0] if items else None
        return _apply_projection(matched[0], projection)

    async def insert_one(self, document: Dict[str, Any], **_kwargs: Any) -> InsertOneResult:
        doc = copy.deepcopy(document)
        if "_id" not in doc or doc["_id"] is None:
            doc["_id"] = ObjectId()
        doc_id = str(doc["_id"])
        self._upsert_raw(doc_id, doc)
        return InsertOneResult(doc["_id"])

    async def insert_many(self, documents: List[Dict[str, Any]], **_kwargs: Any) -> InsertManyResult:
        ids = []
        rows = []
        for raw in documents:
            doc = copy.deepcopy(raw)
            if "_id" not in doc or doc["_id"] is None:
                doc["_id"] = ObjectId()
            ids.append(doc["_id"])
            rows.append((self.name, str(doc["_id"]), json.dumps(_encode(doc))))
        with self._db._lock:
            self._db._conn.executemany(
                "INSERT INTO documents (collection, doc_id, data) VALUES (?, ?, ?) "
                "ON CONFLICT(collection, doc_id) DO UPDATE SET data = excluded.data",
                rows,
            )
            self._db._conn.commit()
        return InsertManyResult(ids)

    async def update_one(self, flt: Dict[str, Any], update: Dict[str, Any], upsert: bool = False, **_kwargs: Any) -> UpdateResult:
        for doc_id, doc in self._load_all():
            if matches_filter(doc, flt):
                updated = apply_update(doc, update, is_insert=False)
                self._upsert_raw(doc_id, updated)
                return UpdateResult(1, 1)
        if upsert:
            base: Dict[str, Any] = {}
            for k, v in (flt or {}).items():
                if not k.startswith("$") and not isinstance(v, dict):
                    _set_nested(base, k, copy.deepcopy(v))
            if "_id" not in base:
                base["_id"] = ObjectId()
            new_doc = apply_update(base, update, is_insert=True)
            self._upsert_raw(str(new_doc["_id"]), new_doc)
            return UpdateResult(0, 0, upserted_id=new_doc["_id"])
        return UpdateResult(0, 0)

    async def update_many(self, flt: Dict[str, Any], update: Dict[str, Any], **_kwargs: Any) -> UpdateResult:
        matched = 0
        for doc_id, doc in self._load_all():
            if matches_filter(doc, flt):
                matched += 1
                updated = apply_update(doc, update, is_insert=False)
                self._upsert_raw(doc_id, updated)
        return UpdateResult(matched, matched)

    async def find_one_and_update(
        self,
        flt: Dict[str, Any],
        update: Dict[str, Any],
        upsert: bool = False,
        sort: Optional[List[Tuple[str, int]]] = None,
        return_document: Any = ReturnDocument.BEFORE,
        **_kwargs: Any,
    ) -> Optional[Dict[str, Any]]:
        matched = [(doc_id, doc) for doc_id, doc in self._load_all() if matches_filter(doc, flt)]
        if sort and matched:
            for field, direction in reversed(sort):
                matched.sort(
                    key=lambda pair: (_get_nested(pair[1], field)[1] is None, str(_norm_cmp(_get_nested(pair[1], field)[1]) or "")),
                    reverse=(direction < 0),
                )
        if matched:
            doc_id, before = matched[0]
            after = apply_update(before, update, is_insert=False)
            self._upsert_raw(doc_id, after)
            want_after = return_document is True or return_document == ReturnDocument.AFTER
            return after if want_after else before
        if upsert:
            base: Dict[str, Any] = {}
            for k, v in (flt or {}).items():
                if not k.startswith("$") and not isinstance(v, dict):
                    _set_nested(base, k, copy.deepcopy(v))
            if "_id" not in base:
                base["_id"] = ObjectId()
            after = apply_update(base, update, is_insert=True)
            self._upsert_raw(str(after["_id"]), after)
            want_after = return_document is True or return_document == ReturnDocument.AFTER
            return after if want_after else None
        return None

    async def delete_one(self, flt: Dict[str, Any], **_kwargs: Any) -> DeleteResult:
        for doc_id, doc in self._load_all():
            if matches_filter(doc, flt):
                self._delete_raw([doc_id])
                return DeleteResult(1)
        return DeleteResult(0)

    async def delete_many(self, flt: Optional[Dict[str, Any]] = None, **_kwargs: Any) -> DeleteResult:
        to_del = [doc_id for doc_id, doc in self._load_all() if matches_filter(doc, flt)]
        deleted = self._delete_raw(to_del)
        return DeleteResult(deleted)

    async def count_documents(self, flt: Optional[Dict[str, Any]] = None, **_kwargs: Any) -> int:
        return sum(1 for _, doc in self._load_all() if matches_filter(doc, flt))

    async def distinct(self, key: str, flt: Optional[Dict[str, Any]] = None, **_kwargs: Any) -> List[Any]:
        seen = []
        for _, doc in self._load_all():
            if matches_filter(doc, flt):
                ok, val = _get_nested(doc, key)
                if ok and val not in seen:
                    seen.append(val)
        return seen

    async def create_indexes(self, _indexes: Any) -> List[str]:
        return []

    async def create_index(self, *_args: Any, **_kwargs: Any) -> str:
        return "local_idx"

    def aggregate(self, pipeline: List[Dict[str, Any]], **_kwargs: Any) -> LocalCursor:
        docs = [doc for _, doc in self._load_all()]
        for stage in pipeline:
            if "$match" in stage:
                docs = [d for d in docs if matches_filter(d, stage["$match"])]
            elif "$unwind" in stage:
                field = str(stage["$unwind"]).lstrip("$")
                unwound = []
                for d in docs:
                    ok, arr = _get_nested(d, field)
                    if ok and isinstance(arr, list):
                        for item in arr:
                            nd = copy.deepcopy(d)
                            _set_nested(nd, field, item)
                            unwound.append(nd)
                docs = unwound
            elif "$group" in stage:
                spec = stage["$group"]
                id_expr = spec.get("_id")
                groups: Dict[Any, tuple[Any, List[Dict[str, Any]]]] = {}
                for d in docs:
                    gk = _eval_expr(d, id_expr)
                    hk = _freeze_hash_key(gk)
                    if hk not in groups:
                        groups[hk] = (gk, [])
                    groups[hk][1].append(d)
                grouped = []
                for gk, members in groups.values():
                    row: Dict[str, Any] = {"_id": gk}
                    for field, acc in spec.items():
                        if field == "_id":
                            continue
                        if isinstance(acc, dict):
                            if "$sum" in acc:
                                expr = acc["$sum"]
                                if expr == 1:
                                    row[field] = len(members)
                                else:
                                    row[field] = sum((_eval_expr(m, expr) or 0) for m in members)
                            elif "$avg" in acc:
                                vals = [_eval_expr(m, acc["$avg"]) for m in members]
                                nums = [v for v in vals if isinstance(v, (int, float))]
                                row[field] = (sum(nums) / len(nums)) if nums else 0
                            elif "$count" in acc:
                                row[field] = len(members)
                    grouped.append(row)
                docs = grouped
            elif "$sort" in stage:
                for k, direction in reversed(list(stage["$sort"].items())):
                    docs.sort(key=lambda d: str(_norm_cmp(_get_nested(d, k)[1]) or ""), reverse=(direction < 0))
            elif "$skip" in stage:
                docs = docs[int(stage["$skip"]):]
            elif "$limit" in stage:
                docs = docs[: int(stage["$limit"])]
            elif "$count" in stage:
                docs = [{stage["$count"]: len(docs)}]
            elif "$project" in stage:
                docs = [_apply_projection(d, stage["$project"]) for d in docs]
        return LocalCursor(docs)


def _freeze_hash_key(v: Any) -> Any:
    if isinstance(v, dict):
        return tuple(sorted((k, _freeze_hash_key(val)) for k, val in v.items()))
    if isinstance(v, list):
        return tuple(_freeze_hash_key(x) for x in v)
    return v


def _coerce_dt(val: Any) -> Optional[datetime]:
    if isinstance(val, datetime):
        return val
    if isinstance(val, str):
        try:
            return datetime.fromisoformat(val.replace("Z", "+00:00"))
        except Exception:
            return None
    return None


def _eval_expr(doc: Dict[str, Any], expr: Any) -> Any:
    if expr is None:
        return None
    if isinstance(expr, str) and expr.startswith("$"):
        _, val = _get_nested(doc, expr[1:])
        return val
    if isinstance(expr, list):
        return [_eval_expr(doc, item) for item in expr]
    if isinstance(expr, dict):
        if "$dateToString" in expr:
            cfg = expr["$dateToString"]
            dt = _coerce_dt(_eval_expr(doc, cfg.get("date")))
            fmt = cfg.get("format", "%Y-%m-%d")
            return dt.strftime(fmt) if dt else ""
        if "$year" in expr:
            dt = _coerce_dt(_eval_expr(doc, expr["$year"]))
            return dt.year if dt else 0
        if "$month" in expr:
            dt = _coerce_dt(_eval_expr(doc, expr["$month"]))
            return dt.month if dt else 0
        if "$dayOfMonth" in expr:
            dt = _coerce_dt(_eval_expr(doc, expr["$dayOfMonth"]))
            return dt.day if dt else 0
        if "$hour" in expr:
            dt = _coerce_dt(_eval_expr(doc, expr["$hour"]))
            return dt.hour if dt else 0
        if "$ifNull" in expr:
            items = expr["$ifNull"]
            if isinstance(items, list) and len(items) >= 2:
                primary = _eval_expr(doc, items[0])
                return primary if primary is not None else _eval_expr(doc, items[1])
            return None
        if "$toLower" in expr:
            val = _eval_expr(doc, expr["$toLower"])
            return str(val).lower() if val is not None else ""
        if "$toUpper" in expr:
            val = _eval_expr(doc, expr["$toUpper"])
            return str(val).upper() if val is not None else ""
        if "$cond" in expr:
            cond = expr["$cond"]
            if isinstance(cond, list) and len(cond) >= 3:
                return _eval_expr(doc, cond[1]) if _eval_expr(doc, cond[0]) else _eval_expr(doc, cond[2])
        return {k: _eval_expr(doc, v) for k, v in expr.items()}
    return expr


class LocalAdminDB:
    async def command(self, cmd: str) -> Dict[str, Any]:
        if cmd == "ping":
            return {"ok": 1}
        return {"ok": 1}


class LocalDatabase:
    def __init__(self, db_path: Optional[Path] = None):
        self.path = db_path or _default_db_path()
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self._lock = threading.RLock()
        self._conn = sqlite3.connect(str(self.path), check_same_thread=False)
        self._conn.execute("PRAGMA journal_mode=WAL")
        self._conn.execute("PRAGMA synchronous=NORMAL")
        self._conn.execute("PRAGMA temp_store=MEMORY")
        self._conn.execute("PRAGMA cache_size=-16384")
        self._conn.execute(
            "CREATE TABLE IF NOT EXISTS documents ("
            "collection TEXT NOT NULL, "
            "doc_id TEXT NOT NULL, "
            "data TEXT NOT NULL, "
            "PRIMARY KEY (collection, doc_id))"
        )
        self._conn.commit()
        self._collections: Dict[str, LocalCollection] = {}

    def __getitem__(self, name: str) -> LocalCollection:
        if name not in self._collections:
            self._collections[name] = LocalCollection(self, name)
        return self._collections[name]

    def __getattr__(self, name: str) -> LocalCollection:
        if name.startswith("_"):
            raise AttributeError(name)
        return self[name]

    async def list_collection_names(self) -> List[str]:
        with self._lock:
            rows = self._conn.execute("SELECT DISTINCT collection FROM documents").fetchall()
        return [r[0] for r in rows]

    async def drop(self) -> None:
        with self._lock:
            self._conn.execute("DELETE FROM documents")
            self._conn.commit()

    def close(self) -> None:
        with self._lock:
            self._conn.close()


class LocalTransaction:
    """Async context manager shim mimicking Motor transaction sessions."""

    async def __aenter__(self) -> "LocalTransaction":
        return self

    async def __aexit__(self, _exc_type, _exc, _tb) -> bool:
        return False


class LocalClientSession:
    """Async context manager shim mimicking Motor ClientSession for LocalDB."""

    async def __aenter__(self) -> "LocalClientSession":
        return self

    async def __aexit__(self, _exc_type, _exc, _tb) -> bool:
        return False

    def start_transaction(self) -> LocalTransaction:
        return LocalTransaction()

    async def commit_transaction(self) -> None:
        return None

    async def abort_transaction(self) -> None:
        return None

    async def end_session(self) -> None:
        return None


class LocalMongoClient:
    def __init__(self, db_path: Optional[Path] = None):
        self._db_path = db_path
        self._dbs: Dict[str, LocalDatabase] = {}
        self.admin = LocalAdminDB()
        self.is_local_fallback = True

    async def start_session(self, **_kwargs: Any) -> LocalClientSession:
        return LocalClientSession()

    def __getitem__(self, name: str) -> LocalDatabase:
        if name not in self._dbs:
            self._dbs[name] = LocalDatabase(self._db_path)
        return self._dbs[name]

    def close(self) -> None:
        for db in self._dbs.values():
            db.close()
        self._dbs.clear()
