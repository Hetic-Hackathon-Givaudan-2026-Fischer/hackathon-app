from sqlalchemy.ext.asyncio import AsyncSession

from app.repositories.data_issues import SqlDataIssueRepository
from app.services.ports import NewDataIssue


async def test_issue_is_saved_open_with_origin(session: AsyncSession) -> None:
    issue = NewDataIssue(53, "Valeur aberrante", None, "req-1", "csv_fallback")

    created = await SqlDataIssueRepository(session).add(issue)

    assert created.id > 0
    assert (created.status, created.data_origin) == ("open", "csv_fallback")
    assert (created.trend_id, created.request_id) == (53, "req-1")
    assert created.created_at.tzinfo is not None
