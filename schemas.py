"""Request and response contracts shared by the RoadScan API routes."""

from pydantic import BaseModel, ConfigDict, EmailStr, Field
from typing import Optional, List
from datetime import datetime

# --- User Schemas ---
class UserBase(BaseModel):
    email: EmailStr
    username: str

class UserCreate(UserBase):
    pass

class UserResponse(UserBase):
    id: int
    points: int
    level: str
    role: str = "citizen"
    created_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


class UserRegister(BaseModel):
    email: EmailStr
    username: str = Field(min_length=2, max_length=60)
    password: str = Field(min_length=8, max_length=128)


class AuthSessionResponse(BaseModel):
    """Public identity returned after the token is placed in an HttpOnly cookie."""
    expires_in: int
    user: UserResponse


# --- Report / Detection Schemas ---
class ReportBase(BaseModel):
    latitude: float
    longitude: float
    defect_type: str
    confidence_score: float
    detection_count: int
    description: Optional[str] = None

class ReportCreate(ReportBase):
    image_url: Optional[str] = None
    annotated_image_url: Optional[str] = None
    geom: Optional[str] = None
    status: str = "detected"
    detections_json: Optional[str] = None
    user_id: Optional[int] = None

class PublicMapPinResponse(BaseModel):
    """Expose only a coarse map point for high-confidence public reports."""
    id: int
    latitude: float
    longitude: float

    model_config = ConfigDict(from_attributes=True)


class ReportResponse(ReportBase):
    """Full report representation for authenticated administrator endpoints."""
    id: int
    image_url: Optional[str] = None
    annotated_image_url: Optional[str] = None
    status: str
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
    user_id: Optional[int] = None
