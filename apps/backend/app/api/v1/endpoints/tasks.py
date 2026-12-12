"""
Tasks API Endpoints (MongoDB)
"""

from fastapi import APIRouter, Depends, Query
from typing import Any, List, Optional
from datetime import datetime
from pydantic import BaseModel, field_validator
from app.middleware import get_current_user

router = APIRouter(prefix="/tasks", tags=["Tasks"])


class TaskResponse(BaseModel):
    id: str
    title: str
    description: Optional[str] = None
    status: Optional[str] = "pending"
    priority: Optional[str] = "medium"
    due_date: Optional[str] = None

    @field_validator("due_date", mode="before")
    @classmethod
    def _coerce_due_date(cls, v: Any) -> Optional[str]:
        if isinstance(v, datetime):
            return v.isoformat()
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
    task_service = TaskService(org_id)
    task = await task_service.create_task(task_in)
    return task