"""field size soil type

Revision ID: 653dc72f5ec4
Revises: 43d4074920a2
Create Date: 2026-12-11 18:50:44.063191

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '653dc72f5ec4'
down_revision: Union[str, None] = '43d4074920a2'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Fields now have a typed-in size and soil type instead of a shape drawn on a map.
    op.add_column("fields", sa.Column("length_m", sa.Float(), nullable=True))
    op.add_column("fields", sa.Column("breadth_m", sa.Float(), nullable=True))
    op.add_column("fields", sa.Column("soil_type", sa.String(length=20), nullable=True))
    # Existing (map-drawn) fields: a square with the same area, so nothing changes size.
    op.execute("UPDATE fields SET length_m = round(sqrt(area_hectares * 10000)::numeric, 1), "
               "breadth_m = round(sqrt(area_hectares * 10000)::numeric, 1)")
    op.alter_column("fields", "length_m", nullable=False)
    op.alter_column("fields", "breadth_m", nullable=False)
    # The map shape is now optional (kept for old fields, not needed for new ones).
    op.alter_column("fields", "boundary", nullable=True)
    op.alter_column("fields", "center_lat", nullable=True)
    op.alter_column("fields", "center_lng", nullable=True)


def downgrade() -> None:
    # Fields added without a map shape can't go back to the old table, so they are removed.
    op.execute("DELETE FROM fields WHERE boundary IS NULL")
    op.alter_column("fields", "center_lng", nullable=False)
    op.alter_column("fields", "center_lat", nullable=False)
    op.alter_column("fields", "boundary", nullable=False)
    op.drop_column("fields", "soil_type")
    op.drop_column("fields", "breadth_m")
    op.drop_column("fields", "length_m")
