"""Run once to seed demo user: demo@amre.ai / Demo1234!"""
from app.db.database import engine, Base, SessionLocal
from app.models.models import User
from app.core.security import get_password_hash

Base.metadata.create_all(bind=engine)
db = SessionLocal()
if not db.query(User).filter(User.email == "demo@amre.ai").first():
    db.add(User(email="demo@amre.ai", full_name="Demo User", hashed_password=get_password_hash("Demo1234!"), role="admin"))
    db.commit()
    print("✅ Demo user created: demo@amre.ai / Demo1234!")
else:
    print("ℹ️  Demo user already exists.")
db.close()
