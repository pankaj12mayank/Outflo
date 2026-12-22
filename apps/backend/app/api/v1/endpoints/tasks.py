"""
Tasks API Endpoints (MongoDB)
"""

from fastapi import APIRouter, Depends, HTTPException, Query, status
from typing import Any, List, Optional
from datetime import datetime
from pydantic import BaseModel, field_validator, model_validator
from app.middleware import get_current_user

router = APIRouter(prefix="/tasks", tags=["Tasks"])

ALLOWED_TASK_TYPES = {"send_email", "personalize_content", "enrich_lead", "scrape_data"}


class TaskResponse(BaseModel):
    id: str
    title: Optional[str] = None
    description: Optional[str] = None
    status: Optional[str] = "pending"
    priority: Optional[str] = "medium"
    due_date: Optional[str] = None

    @model_validator(mode="before")
    @classmethod
    def _derive_title(cls, data: Any) -> Any:
        if isinstance(data, dict) and not data.get("title"):
            data = {**data, "title": data.get("task_name") or data.get("task_type") or "Task"}
        return data

    @field_validator("due_date", mode="before")
    @classmethod
    def _coerce_due_date(cls, v: Any) -> Optional[str]:
        if isinstance(v, datetime):
            return v.isoformat()
        return None if v is None else str(v)

    @field_validator("priority", mode="before")
    @classmethod
    def _coerce_priority(cls, v: Any) -> Optional[str]:
        return None if v is None else str(v)


@router.get("", response_model=List[TaskResponse])
async def list_tasks(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    status: Optional[str] = None,
    current_user: dict = Depends(get_current_user),
):
    from app.repositories.mongo_repositories import TaskRepository
    org_id = current_user.get("organization_id")
    task_repo = TaskRepository(org_id)
    if status:
        tasks = await task_repo.get_many_by({"status": status})
    else:
        tasks = await task_repo.get_all(skip, limit)
    return tasks


@router.post("", response_model=TaskResponse)
async def create_task(
    task_in: dict,
    current_user: dict = Depends(get_current_user),
):
    from app.services.task_service import TaskService
    org_id = current_user.get("organization_id")
    if not org_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="User must belong to an organization",
        )

    for field in ("task_type", "task_name"):
        value = task_in.get(field)
        if value is not None and value not in ALLOWED_TASK_TYPES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid {field}. Allowed: {sorted(ALLOWED_TASK_TYPES)}",
            )
    if not (task_in.get("task_type") or task_in.get("task_name")):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="task_type is required",
        )

    safe_in = dict(task_in)
    safe_in["organization_id"] = org_id
    task_service = TaskService(org_id)
    task = await task_service.create_task(safe_in)
    return task