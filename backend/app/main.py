import os

from fastapi import Depends, FastAPI, HTTPException, Query, Response, status
from sqlalchemy import or_, select, text
from sqlalchemy.orm import Session

from .database import get_db
from .models import Activity, Application
from .schemas import ActivityOut, ApplicationInput, ApplicationOut, Status

app = FastAPI(title="Job Tracker", version="1.0.0")


@app.on_event("startup")
def seed_synthetic_data():
    if os.environ.get("SEED_SYNTHETIC_DATA", "").lower() != "true":
        return
    from .database import SessionLocal

    synthetic = [
        {"company": "Example Airlines", "role": "Platform Engineer", "status": "interviewing", "notes": "Synthetic example"},
        {"company": "Example Cloud", "role": "Python Developer", "status": "applied", "notes": "Synthetic example"},
        {"company": "Example Labs", "role": "Frontend Engineer", "status": "saved", "notes": "Synthetic example"},
    ]
    with SessionLocal() as db:
        if db.query(Application).count() == 0:
            db.add_all([Application(**item) for item in synthetic])
            db.commit()


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/ready")
def ready(db: Session = Depends(get_db)):
    db.execute(text("SELECT 1"))
    return {"status": "ok"}


def find_application(db: Session, application_id: int) -> Application:
    application = db.get(Application, application_id)
    if application is None:
        raise HTTPException(status_code=404, detail="Application not found")
    return application


def input_values(payload: ApplicationInput) -> dict:
    values = payload.model_dump()
    values["status"] = payload.status.value
    values["link"] = str(payload.link) if payload.link else None
    return values


@app.get("/api/applications", response_model=list[ApplicationOut])
def list_applications(
    q: str = Query(default="", max_length=200),
    status_filter: Status | None = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
):
    query = select(Application)
    if q.strip():
        term = f"%{q.strip()}%"
        query = query.where(or_(Application.company.ilike(term), Application.role.ilike(term)))
    if status_filter:
        query = query.where(Application.status == status_filter.value)
    return db.scalars(query.order_by(Application.updated_at.desc(), Application.id.desc())).all()


@app.post("/api/applications", response_model=ApplicationOut, status_code=201)
def create_application(payload: ApplicationInput, db: Session = Depends(get_db)):
    application = Application(**input_values(payload))
    db.add(application)
    db.flush()
    db.add(Activity(application_id=application.id, action="created", changes={}))
    db.commit()
    db.refresh(application)
    return application


@app.get("/api/applications/{application_id}", response_model=ApplicationOut)
def get_application(application_id: int, db: Session = Depends(get_db)):
    return find_application(db, application_id)


@app.put("/api/applications/{application_id}", response_model=ApplicationOut)
def update_application(application_id: int, payload: ApplicationInput, db: Session = Depends(get_db)):
    application = find_application(db, application_id)
    changes = {}
    for field, new_value in input_values(payload).items():
        old_value = getattr(application, field)
        if old_value != new_value:
            changes[field] = {
                "from": old_value.isoformat() if hasattr(old_value, "isoformat") else old_value,
                "to": new_value.isoformat() if hasattr(new_value, "isoformat") else new_value,
            }
            setattr(application, field, new_value)
    if changes:
        db.add(Activity(application_id=application.id, action="updated", changes=changes))
    db.commit()
    db.refresh(application)
    return application


@app.delete("/api/applications/{application_id}", status_code=204)
def delete_application(application_id: int, db: Session = Depends(get_db)):
    db.delete(find_application(db, application_id))
    db.commit()
    return Response(status_code=204)


@app.get("/api/applications/{application_id}/activities", response_model=list[ActivityOut])
def list_activities(application_id: int, db: Session = Depends(get_db)):
    find_application(db, application_id)
    return db.scalars(
        select(Activity)
        .where(Activity.application_id == application_id)
        .order_by(Activity.created_at.desc(), Activity.id.desc())
    ).all()
