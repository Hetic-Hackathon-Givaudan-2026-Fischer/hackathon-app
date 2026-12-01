from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from tests.integration.conftest import SCHEMA_FILES


def test_every_schema_file_is_played_but_not_the_seed() -> None:
    names = [path.name for path in SCHEMA_FILES]

    assert "003-report-issues.sql" in names
    assert not any("seed" in name for name in names)


async def test_table_exists(session: AsyncSession) -> None:
    query = text("SELECT to_regclass(:name)")

    assert await session.scalar(query, {"name": "public.data_issues"}) is not None
