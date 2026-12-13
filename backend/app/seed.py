"""Seed demo data: one admin, one user and a few upcoming events.

Run directly:  python -m app.seed
Also called on API startup when the events table is empty
(disable with SEED_ON_STARTUP=0).
"""
from datetime import timedelta

from . import models
from .database import Base, SessionLocal, engine
from .models import utcnow
from .security import hash_password

SAMPLE_EVENTS = [
    # code, name, venue, category, days_from_now, price, seats
    ("ROCK-NIGHT-2026", "Rock Night Live", "Phoenix Arena, Mumbai", "Music", 6, 499.0, 120),
    ("JAZZ-EVE-2026", "Jazz Evening Under Stars", "Blue Note Hall, Bengaluru", "Music", 9, 999.0, 60),
    ("AI-SUMMIT-2026", "Applied AI Summit", "Tech Park Convention Centre, Bengaluru", "Tech", 13, 1999.0, 300),
    ("COMEDY-CLUB-2026", "Stand-up Comedy Night", "Canvas Laugh Club, Mumbai", "Comedy", 4, 699.0, 80),
    ("FOOD-FEST-2026", "Street Food Festival", "Jio World Garden, Mumbai", "Food", 16, 299.0, 500),
    ("THEATRE-2026", "A Midsummer Night's Dream", "Prithvi Theatre, Mumbai", "Theatre", 20, 799.0, 45),
]


def seed(db) -> None:
    if db.query(models.Event).count() > 0:
        return
    if db.query(models.User).filter(models.User.email == "admin@demo.com").first() is None:
        db.add(models.User(
            name="Demo Admin", email="admin@demo.com",
            password_hash=hash_password("admin123"), is_admin=True,
        ))
    if db.query(models.User).filter(models.User.email == "user@demo.com").first() is None:
        db.add(models.User(
            name="Demo User", email="user@demo.com",
            password_hash=hash_password("user1234"), is_admin=False,
        ))
    now = utcnow()
    for code, name, venue, category, days, price, seats in SAMPLE_EVENTS:
        db.add(models.Event(
            code=code, name=name, venue=venue, category=category,
            starts_at=now + timedelta(days=days, hours=3),
            price=price, seats_available=seats,
        ))
    db.commit()


if __name__ == "__main__":
    Base.metadata.create_all(bind=engine)
    session = SessionLocal()
    seed(session)
    print(f"Seeded. Events in DB: {session.query(models.Event).count()}")
    session.close()
