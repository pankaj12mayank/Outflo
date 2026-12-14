import pytest
from httpx import AsyncClient, ASGITransport
from app.main import app


@pytest.fixture
async def client():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac


@pytest.mark.asyncio
async def test_health_check(client):
    response = await client.get("/api/v1/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"


@pytest.mark.asyncio
async def test_root(client):
    response = await client.get("/")
    assert response.status_code == 200
    data = response.json()
    assert "version" in data


@pytest.mark.asyncio
async def test_windows_installer_info_endpoint(client):
    response = await client.get("/api/v1/downloads/windows-installer/info")
    assert response.status_code == 200
    data = response.json()
    assert data["filename"] == "Outflo-Windows-x64.zip"


@pytest.mark.asyncio
async def test_free_builtin_ai_provider_works_without_api_key():
    from app.services.ai.providers import AIRequest, FreeBuiltInProvider

    provider = FreeBuiltInProvider()
    assert await provider.health_check() is True
    assert provider.estimated_cost_per_1k_tokens == 0.0

    email_resp = await provider.generate(
        AIRequest(
            prompt="Write a cold outreach email with subject line and body. Recipient: Maya | Company: Nimbus AI | Context: outbound pipeline",
            model="outflo-free-v1",
        )
    )
    assert "Subject:" in email_resp.content
    assert "Nimbus AI" in email_resp.content

    cls_resp = await provider.generate(
        AIRequest(
            prompt="Classify this email reply into ONE category only. Subject: Pricing | Body: Can you send pricing and schedule a call?",
            model="outflo-free-v1",
        )
    )
    assert cls_resp.content in {"pricing_inquiry", "meeting_request", "interested"}