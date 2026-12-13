import os
from datetime import datetime, timezone

from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from . import models, schemas
from .database import Base, engine, get_db
from .security import create_access_token, decode_access_token, hash_password, verify_password

Base.metadata.create_all(bind=engine)

app = FastAPI(title="Event Ticket Booking System")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def utcnow():
    return datetime.now(timezone.utc).replace(tzinfo=None)


def to_naive_utc(value):
    """Store all datetimes as naive UTC, whatever offset the client sent."""
    if value is not None and value.tzinfo is not None:
        return value.astimezone(timezone.utc).replace(tzinfo=None)
    return value


def get_current_user(
    authorization: str = Header(default=""), db: Session = Depends(get_db)
) -> models.User:
    if not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing or invalid token")
    user_id = decode_access_token(authorization.removeprefix("Bearer ").strip())
    if user_id is None:
        raise HTTPException(status_code=401, detail="Missing or invalid token")
    user = db.get(models.User, user_id)
    if user is None:
        raise HTTPException(status_code=401, detail="User not found")
    return user


def require_admin(user: models.User = Depends(get_current_user)) -> models.User:
    if not user.is_admin:
        raise HTTPException(status_code=403, detail="Admin access required")
    return user


def auth_response(user: models.User) -> schemas.AuthResponse:
    return schemas.AuthResponse(
        access_token=create_access_token(user.id),
        user=schemas.UserOut.model_validate(user),
    )


@app.post("/api/auth/register", response_model=schemas.AuthResponse, status_code=201)
def register(payload: schemas.RegisterRequest, db: Session = Depends(get_db)):
    existing = db.query(models.User).filter(models.User.email == payload.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    user = models.User(
        name=payload.name,
        email=payload.email,
        password_hash=hash_password(payload.password),
        is_admin=payload.is_admin,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return auth_response(user)


@app.post("/api/auth/login", response_model=schemas.AuthResponse)
def login(payload: schemas.LoginRequest, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.email == payload.email).first()
    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    return auth_response(user)


@app.get("/api/bookings/me", response_model=list[schemas.BookingOut])
def my_bookings(
    user: models.User = Depends(get_current_user), db: Session = Depends(get_db)
):
    return (
        db.query(models.Booking)
        .filter(models.Booking.user_id == user.id)
        .order_by(models.Booking.booked_at.desc())
        .all()
    )


def get_event_or_404(db: Session, event_id: int) -> models.Event:
    event = db.get(models.Event, event_id)
    if event is None:
        raise HTTPException(status_code=404, detail="Event not found")
    return event


def ensure_unique_code(db: Session, code: str, exclude_id: int | None = None):
    query = db.query(models.Event).filter(models.Event.code == code)
    if exclude_id is not None:
        query = query.filter(models.Event.id != exclude_id)
    if query.first() is not None:
        raise HTTPException(
            status_code=400, detail=f"Event code '{code}' already exists"
        )


@app.post("/api/events", response_model=schemas.EventOut, status_code=201)
def create_event(
    payload: schemas.EventCreate,
    admin: models.User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    ensure_unique_code(db, payload.code)
    data = payload.model_dump()
    data["starts_at"] = to_naive_utc(data["starts_at"])
    event = models.Event(**data)
    db.add(event)
    db.commit()
    db.refresh(event)
    return event


@app.get("/api/events", response_model=list[schemas.EventOut])
def list_upcoming_events(db: Session = Depends(get_db)):
    return (
        db.query(models.Event)
        .filter(models.Event.starts_at > utcnow())
        .order_by(models.Event.starts_at.asc())
        .all()
    )


@app.put("/api/events/{event_id}", response_model=schemas.EventOut)
def update_event(
    event_id: int,
    payload: schemas.EventUpdate,
    admin: models.User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    event = get_event_or_404(db, event_id)
    updates = payload.model_dump(exclude_unset=True)
    if "code" in updates and updates["code"] != event.code:
        ensure_unique_code(db, updates["code"], exclude_id=event.id)
    if updates.get("starts_at") is not None:
        updates["starts_at"] = to_naive_utc(updates["starts_at"])
    for field, value in updates.items():
        setattr(event, field, value)
    db.commit()
    db.refresh(event)
    return event


@app.delete("/api/events/{event_id}")
def delete_event(
    event_id: int,
    admin: models.User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    event = get_event_or_404(db, event_id)
    db.delete(event)
    db.commit()
    return {"detail": "Event deleted"}


@app.get("/api/events/search", response_model=list[schemas.EventOut])
def search_events(
    name: str | None = None,
    venue: str | None = None,
    category: str | None = None,
    date_from: datetime | None = None,
    date_to: datetime | None = None,
    min_price: float | None = None,
    max_price: float | None = None,
    db: Session = Depends(get_db),
):
    query = db.query(models.Event).filter(models.Event.starts_at > utcnow())
    if name:
        query = query.filter(models.Event.name.ilike(f"%{name}%"))
    if venue:
        query = query.filter(models.Event.venue.ilike(f"%{venue}%"))
    if category:
        query = query.filter(models.Event.category.ilike(f"%{category}%"))
    if date_from is not None:
        query = query.filter(models.Event.starts_at >= to_naive_utc(date_from))
    if date_to is not None:
        query = query.filter(models.Event.starts_at <= to_naive_utc(date_to))
    if min_price is not None:
        query = query.filter(models.Event.price >= min_price)
    if max_price is not None:
        query = query.filter(models.Event.price <= max_price)
    return query.order_by(models.Event.starts_at.asc()).all()


@app.post("/api/events/{event_id}/book", response_model=schemas.BookingOut, status_code=201)
def book_tickets(
    event_id: int,
    payload: schemas.BookRequest,
    user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    event = get_event_or_404(db, event_id)
    if payload.tickets < 1:
        raise HTTPException(status_code=400, detail="Tickets must be at least 1")
    if event.starts_at <= utcnow():
        raise HTTPException(status_code=400, detail="Cannot book an event that has already started")
    if payload.tickets > event.seats_available:
        raise HTTPException(
            status_code=400,
            detail=f"Only {event.seats_available} seat(s) available",
        )
    event.seats_available -= payload.tickets
    booking = models.Booking(
        user_id=user.id,
        event_id=event.id,
        tickets=payload.tickets,
        total_price=round(event.price * payload.tickets, 2),
        status="confirmed",
    )
    db.add(booking)
    db.commit()
    db.refresh(booking)
    return booking


@app.post("/api/bookings/{booking_id}/cancel", response_model=schemas.BookingOut)
def cancel_booking(
    booking_id: int,
    user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    booking = db.get(models.Booking, booking_id)
    if booking is None:
        raise HTTPException(status_code=404, detail="Booking not found")
    if booking.user_id != user.id:
        raise HTTPException(status_code=403, detail="Only the booking owner can cancel")
    if booking.status == "cancelled":
        raise HTTPException(status_code=400, detail="Booking is already cancelled")
    event = db.get(models.Event, booking.event_id)
    if event is not None and event.starts_at <= utcnow():
        raise HTTPException(status_code=400, detail="Cannot cancel after the event has started")
    booking.status = "cancelled"
    if event is not None:
        event.seats_available += booking.tickets
    db.commit()
    db.refresh(booking)
    return booking


@app.post("/api/events/{event_id}/add-seats", response_model=schemas.EventOut)
def add_seats(
    event_id: int,
    payload: schemas.AddSeatsRequest,
    admin: models.User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    event = get_event_or_404(db, event_id)
    event.seats_available += payload.seats
    db.commit()
    db.refresh(event)
    return event


@app.on_event("startup")
def seed_on_startup():
    if os.environ.get("SEED_ON_STARTUP", "1") == "0":
        return
    from .database import SessionLocal
    from .seed import seed

    db = SessionLocal()
    try:
        seed(db)
    finally:
        db.close()


# Serve the built React frontend (single-service deployment). In local dev
# the frontend runs separately on Vite, so this only activates when a
# production build exists at frontend/dist.
from pathlib import Path

from fastapi.staticfiles import StaticFiles

_dist = Path(__file__).resolve().parents[2] / "frontend" / "dist"
if _dist.is_dir():
    app.mount("/", StaticFiles(directory=_dist, html=True), name="frontend")
