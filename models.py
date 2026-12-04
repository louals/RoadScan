"""SQLAlchemy records for citizen accounts and their submitted road reports."""

from sqlalchemy import Column, Integer, String, Float, Text, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from database import Base

class User(Base):
    """A citizen or administrator identity with owned reports."""
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True)
    username = Column(String)
    password_hash = Column(String(255), nullable=True)
    role = Column(String(30), nullable=False, default="citizen", server_default="citizen")
    points = Column(Integer, default=0)
    level = Column(String)
    created_at = Column(DateTime(timezone=True))

    # Relationship to reports
    reports = relationship("Report", back_populates="user")


class Report(Base):
    """One photo-based road scan and its inferred coordinates and result."""
    __tablename__ = "reports"

    id = Column(Integer, primary_key=True, index=True)
    image_url = Column(String)
    annotated_image_url = Column(String)
    latitude = Column(Float)
    longitude = Column(Float)
    geom = Column(String)  # PostGIS geometry field representation
    status = Column(String)
    confidence_score = Column(Float)
    defect_type = Column(String)
    detection_count = Column(Integer)
    detections_json = Column(Text)
    description = Column(Text)
    user_id = Column(Integer, ForeignKey("users.id"))
    created_at = Column(DateTime(timezone=True))
    updated_at = Column(DateTime(timezone=True))

    # Relationship back to user
    user = relationship("User", back_populates="reports")
