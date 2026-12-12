from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

from .models import uid


class Schema(BaseModel):
    model_config = ConfigDict(extra="forbid", from_attributes=True, allow_inf_nan=False)


Color = Annotated[str, StringConstraints(pattern=r"^#[0-9a-fA-F]{6}$")]
Title = Annotated[str, StringConstraints(max_length=500)]
Name = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)
]
Desc = Annotated[str, StringConstraints(max_length=2000)]
Option = Annotated[str, StringConstraints(max_length=200)]
Id = Annotated[
    str,
    StringConstraints(
        pattern=r"^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$"
    ),
]
Kind = Literal[
    "short", "long", "choice", "dropdown", "email", "number", "yesno", "rating"
]


class Theme(Schema):
    primary: Color = "#303dba"
    background: Color = "#ffffff"
    font: Literal["Sans", "Serif", "Mono"] = "Sans"


class Screen(Schema):
    title: Title = ""
    description: Desc = ""


class Welcome(Screen):
    enabled: bool = False


class Preferences(Schema):
    theme: Theme = Theme()
    welcome: Welcome = Welcome()
    thanks: Screen = Screen(
        title="Thank you!", description="Your response has been recorded."
    )


class QuestionData(Schema):
    id: Id = Field(default_factory=uid)
    type: Kind
    title: Title = ""
    description: Desc = ""
    required: bool = False
    options: list[Option] = Field(default_factory=list, max_length=50)
    scale: int = Field(5, ge=2, le=10, strict=True)


class Create(Schema):
    title: Name = "Untitled form"
    description: Desc = ""
    cover: int = Field(0, ge=0, le=2)
    settings: Preferences = Preferences()
    questions: list[QuestionData] = Field(default_factory=list, max_length=100)

    @model_validator(mode="after")
    def unique_ids(self):
        if len({q.id for q in self.questions}) != len(self.questions):
            raise ValueError("Duplicate question ID")
        return self


class Patch(Schema):
    revision: int = Field(ge=1)
    title: Name | None = None
    description: Desc | None = None
    settings: Preferences | None = None
    questions: list[QuestionData] | None = Field(None, max_length=100)


class Version(Schema):
    revision: int = Field(ge=1)


class Submission(Version):
    token: UUID
    answers: dict[
        Id, Annotated[str, StringConstraints(max_length=10000)] | int | float | None
    ] = Field(max_length=100, strict=True)

    @model_validator(mode="before")
    @classmethod
    def strict_answers(cls, data):
        if isinstance(data, dict) and isinstance(data.get("answers"), dict):
            if any(
                type(x) not in (str, int, float, type(None))
                for x in data["answers"].values()
            ):
                raise ValueError("Invalid answer type")
        return data


class QuestionPatch(Version):
    type: Kind | None = None
    title: Title | None = None
    description: Desc | None = None
    required: bool | None = None
    options: list[Option] | None = Field(None, max_length=50)
    scale: int | None = Field(None, ge=2, le=10, strict=True)


class Order(Version):
    ids: list[Id] = Field(max_length=100)
