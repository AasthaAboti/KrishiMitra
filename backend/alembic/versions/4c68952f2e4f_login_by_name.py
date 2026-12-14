"""login by name

Revision ID: 4c68952f2e4f
Revises: 653dc72f5ec4
Create Date: 2026-12-14 18:35:22.657891

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '4c68952f2e4f'
down_revision: Union[str, None] = '653dc72f5ec4'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Farmers now log in with their name instead of an email.
    # 1. Tidy names (trim, single spaces), the same way new names are tidied.
    op.execute(r"UPDATE users SET full_name = regexp_replace(btrim(full_name), '\s+', ' ', 'g')")
    # 2. Names must be unique (ignoring capitals): if two accounts share one, the newer gets its id added.
    op.execute(
        "UPDATE users u SET full_name = u.full_name || ' ' || u.id "
        "WHERE EXISTS (SELECT 1 FROM users v WHERE lower(v.full_name) = lower(u.full_name) AND v.id < u.id)"
    )
    op.create_index("ix_users_full_name_lower", "users", [sa.text("lower(full_name)")], unique=True)
    # 3. Email is no longer asked for; old accounts keep theirs.
    op.alter_column("users", "email", nullable=True)


def downgrade() -> None:
    op.execute("DELETE FROM users WHERE email IS NULL")  # accounts made without an email can't go back
    op.alter_column("users", "email", nullable=False)
    op.drop_index("ix_users_full_name_lower", table_name="users")
