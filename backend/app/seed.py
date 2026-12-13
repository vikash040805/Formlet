from datetime import timedelta
from random import Random
from uuid import uuid4

from sqlalchemy import select

from .models import Form, now
from .schemas import Create, Preferences, QuestionData, Submission, Theme, Welcome
from .services.forms import create, publish
from .services.results import submit


def q(kind, title, *options, required=True, description=""):
    return QuestionData(
        type=kind,
        title=title,
        options=list(options),
        required=required,
        description=description,
    )


def seed(db, demo=False):
    if not demo and db.scalar(select(Form.id).limit(1)):
        return
    sets = [
        (
            "Customer Feedback Survey",
            "#3248ad",
            "#fffdf4",
            [
                q(
                    "short",
                    "What’s your name?",
                    description="Just your first name is great.",
                ),
                q("rating", "How would you rate your experience?"),
                q(
                    "choice",
                    "What did you enjoy most?",
                    "Ease of use",
                    "Customer support",
                    "Product quality",
                    "Value for money",
                ),
                q("long", "What could we do better?", required=False),
                q("email", "Where can we follow up?", required=False),
            ],
            12 if demo else 128,
        ),
        (
            "Employee Satisfaction Survey",
            "#5d42ae",
            "#faf7ff",
            [
                q("yesno", "Do you feel supported by your team?"),
                q("rating", "How satisfied are you at work?"),
                q(
                    "dropdown",
                    "Which team do you work with?",
                    "Engineering",
                    "Design",
                    "Operations",
                    "Marketing",
                ),
                q(
                    "choice",
                    "What would improve your workday?",
                    "Flexible hours",
                    "More focus time",
                    "Mentoring",
                    "Team activities",
                ),
                q("long", "What else should we know?", required=False),
            ],
            6 if demo else 64,
        ),
        (
            "Event Registration",
            "#136653",
            "#f1fcf6",
            [
                q("short", "What’s your full name?"),
                q(
                    "email",
                    "What’s your email address?",
                    description="We’ll send your ticket here.",
                ),
                q(
                    "dropdown",
                    "Which session will you attend?",
                    "Morning",
                    "Afternoon",
                    "Both",
                ),
                q("number", "How many guests will you bring?"),
            ],
            0,
        ),
    ]
    rng = Random(7)
    stamp = now()
    for i, (name, primary, bg, questions, n) in enumerate(sets):
        prefs = Preferences(
            theme=Theme(primary=primary, background=bg),
            welcome=Welcome(
                enabled=i == 0,
                title="We’d love your feedback!" if i == 0 else "",
                description="Five quick questions to help us improve."
                if i == 0
                else "",
            ),
        )
        f = create(db, Create(title=name, settings=prefs, questions=questions, cover=i))
        f.created_at = stamp - timedelta(days=40)
        if n:
            publish(f, 1)
            f.published_at = f.created_at
            for j in range(n):
                person = rng.choice(
                    [
                        "Sam",
                        "Maya",
                        "Luca",
                        "Priya",
                        "Theo",
                        "Nina",
                        "Noah",
                        "Ada",
                        "Arjun",
                        "Zoe",
                    ]
                )
                sample = dict(
                    short=person,
                    email=f"{person.lower()}{j}@example.com",
                    long=rng.choice(
                        [
                            "More workshops would be great.",
                            "Nothing comes to mind.",
                            "Clearer updates, please.",
                            None,
                        ]
                    ),
                    rating=rng.choice([2, 3, 4, 4, 5, 5, 5]),
                    yesno=rng.choice(["Yes", "Yes", "Yes", "No"]),
                )
                answers = {
                    x.id: rng.choice(x.options) if x.options else sample[x.type]
                    for x in questions
                }
                response = submit(
                    db, f, Submission(revision=1, token=uuid4(), answers=answers)
                )
                response.submitted_at = stamp - timedelta(
                    minutes=(j + 1) * 171 + i * 53
                )
        f.updated_at = stamp - timedelta(minutes=[12, 180, 1440][i])
