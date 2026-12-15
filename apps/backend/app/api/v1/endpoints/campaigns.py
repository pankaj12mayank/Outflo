"""
Campaigns API Endpoints (MongoDB)
"""

from fastapi import APIRouter, Depends, HTTPException, Query, status
from typing import Any, List, Optional
from datetime import datetime
from pydantic import BaseModel, field_validator
from app.middleware.rbac import get_current_user_with_role, require_permissions

router = APIRouter(prefix="/campaigns", tags=["Campaigns"])


class CampaignResponse(BaseModel):
    id: str
    name: str
    description: Optional[str] = None
    status: Optional[str] = "draft"
    created_at: Optional[str] = None

    @field_validator("created_at", mode="before")
    @classmethod
    def _coerce_created_at(cls, v: Any) -> Optional[str]:
        if isinstance(v, datetime):
            return v.isoformat()
        return None if v is None else str(v)


@router.get("", response_model=List[CampaignResponse])
async def list_campaigns(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    current_user: dict = Depends(get_current_user_with_role),
):
    from app.services.campaign_service import CampaignService
    org_id = current_user.get("organization_id")
    campaign_service = CampaignService(org_id)
    campaigns = await campaign_service.get_campaigns(skip, limit)
    return campaigns


@router.post("", response_model=CampaignResponse, status_code=status.HTTP_201_CREATED)
async def create_campaign(
    campaign_in: dict,
    current_user: dict = Depends(require_permissions(["campaigns:create"])),
):
    from app.services.campaign_service import CampaignService
    from app.middleware.plan_limiter import enforce_limit

    org_id = current_user.get("organization_id")
    await enforce_limit(org_id, "campaigns")
    campaign_service = CampaignService(org_id)
    campaign = await campaign_service.create_campaign(campaign_in)
    return campaign


@router.get("/{campaign_id}", response_model=CampaignResponse)
async def get_campaign(
    campaign_id: str,
    current_user: dict = Depends(require_permissions(["campaigns:read"])),
):
    from app.services.campaign_service import CampaignService
    org_id = current_user.get("organization_id")
    campaign_service = CampaignService(org_id)
    campaign = await campaign_service.get_campaign(campaign_id)
    if not campaign:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Campaign not found")
    return campaign


@router.patch("/{campaign_id}", response_model=CampaignResponse)
async def update_campaign(
    campaign_id: str,
    campaign_in: dict,
    current_user: dict = Depends(require_permissions(["campaigns:update"])),
):
    from app.services.campaign_service import CampaignService
    org_id = current_user.get("organization_id")
    campaign_service = CampaignService(org_id)
    campaign = await campaign_service.update_campaign(campaign_id, campaign_in)
    if not campaign:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Campaign not found")
    return campaign


@router.delete("/{campaign_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_campaign(
    campaign_id: str,
    current_user: dict = Depends(require_permissions(["campaigns:delete"])),
):
    from app.services.campaign_service import CampaignService
    org_id = current_user.get("organization_id")
    campaign_service = CampaignService(org_id)
    result = await campaign_service.delete_campaign(campaign_id)
    if not result:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Campaign not found")
    return None


@router.post("/{campaign_id}/start", response_model=CampaignResponse)
@router.post("/{campaign_id}/launch", response_model=CampaignResponse)
async def start_campaign(
    campaign_id: str,
    current_user: dict = Depends(require_permissions(["campaigns:start"])),
):
    from app.services.campaign_service import CampaignService
    org_id = current_user.get("organization_id")
    campaign_service = CampaignService(org_id)
    campaign = await campaign_service.start_campaign(campaign_id)
    if not campaign:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Campaign not found")
    return campaign


@router.post("/{campaign_id}/pause", response_model=CampaignResponse)
async def pause_campaign(
    campaign_id: str,
    current_user: dict = Depends(require_permissions(["campaigns:pause"])),
):
    from app.services.campaign_service import CampaignService
    org_id = current_user.get("organization_id")
    campaign_service = CampaignService(org_id)
    campaign = await campaign_service.pause_campaign(campaign_id)
    if not campaign:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Campaign not found")
    return campaign


@router.get("/{campaign_id}/stats")
async def get_campaign_stats(
    campaign_id: str,
    current_user: dict = Depends(require_permissions(["campaigns:read"])),
):
    from app.services.campaign_service import CampaignService
    org_id = current_user.get("organization_id")
    campaign_service = CampaignService(org_id)
    stats = await campaign_service.get_campaign_stats(campaign_id)
    return stats or {
        "total_sent": 0,
        "total_opened": 0,
        "total_clicked": 0,
        "total_replied": 0,
        "total_bounced": 0,
        "open_rate": 0.0,
        "click_rate": 0.0,
        "reply_rate": 0.0,
        "bounce_rate": 0.0,
    }