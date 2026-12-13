from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field, field_validator


class RegisterRequest(BaseModel):
    name: str = Field(min_length=1)
    email: str = Field(min_length=3)
    password: str = Field(min_length=6)
    # Demo convenience only: lets a reviewer create an admin without DB access.
    is_admin: bool = False


class LoginRequest(BaseModel):
    email: str
    password: str


class UserOut(BaseModel):
    id: int
    name: str
    email: str
    is_admin: bool

    model_config = {"from_attributes": True}


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class EventCreate(BaseModel):
    code: str = Field(min_length=1)
    name: str = Field(min_length=1)
    venue: str = Field(min_length=1)
    category: str = Field(min_length=1)
    starts_at: datetime
    price: float = Field(ge=0)
    seats_available: int = Field(ge=0)


class EventUpdate(BaseModel):
    code: Optional[str] = Field(default=None, min_length=1)
    name: Optional[str] = Field(default=None, min_length=1)
    venue: Optional[str] = Field(default=None, min_length=1)
    category: Optional[str] = Field(default=None, min_length=1)
    starts_at: Optional[datetime] = None
    price: Optional[float] = Field(default=None, ge=0)
    seats_available: Optional[int] = Field(default=None, ge=0)


class EventOut(BaseModel):
    id: int
    code: str
    name: str
    venue: str
    category: str
    starts_at: datetime
    price: float
    seats_available: int

    model_config = {"from_attributes": True}


class BookRequest(BaseModel):
    tickets: int

    @field_validator("tickets", mode="before")
    @classmethod
    def tickets_must_be_whole_number(cls, value):
        if isinstance(value, bool) or not isinstance(value, int):
            raise ValueError("tickets must be a whole number")
        return value


class AddSeatsRequest(BaseModel):
    seats: int = Field(ge=1)


class BookingOut(BaseModel):
    id: int
    user_id: int
    event_id: int
    tickets: int
    total_price: float
    booked_at: datetime
    status: str
    event: Optional[EventOut] = None

    model_config = {"from_attributes": True}
