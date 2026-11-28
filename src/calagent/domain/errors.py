"""Failures the agent reports to callers; each message is a readable predicate or reason."""


class InvalidMonthError(ValueError):
    def __init__(self, text: str) -> None:
        super().__init__(f"{text!r} is not a billing month; expected YYYY-MM")


class StatementError(Exception):
    """A statement could not be read or looked up; the message is the predicate. The parser's
    messages are clauses about the file ("it has no pages") that StatementsFolder puts after its
    name."""


class StatementMissing(StatementError):
    def __init__(self, month: str) -> None:
        super().__init__(f"has no statement for {month}")


class InvalidTokenError(Exception):
    def __init__(self, cause: str) -> None:
        super().__init__(cause)
        self.cause = cause


class UnusableFile(StatementError):
    """A file in a person's folder cannot be used; the reason stays out of what the page shows."""

    def __init__(self, verb: str, file_name: str, reason: str) -> None:
        super().__init__(f"could not {verb} {file_name}: {reason}")
        self.file_name = file_name
        self.reason = reason


class UploadRefused(Exception):
    """A statements-page request, an upload or a delete, was refused. The type is the stable name
    the page shows its own wording for, the fields are what that wording names (file, month), and
    the message is the English reason for logs and curl."""

    def __init__(self, type: str, message: str, **fields: str) -> None:
        super().__init__(message)
        self.type = type
        self.fields = fields


class CategorizerError(Exception):
    """The merchant categorizer failed; the message is a predicate."""


class ClassifierError(Exception):
    """The merchant classifier failed; the message is a predicate."""
