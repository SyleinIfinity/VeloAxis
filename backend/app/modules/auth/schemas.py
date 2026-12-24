from pydantic import BaseModel, Field


class ForgotPasswordRequest(BaseModel):
    email: str


class EmailRequest(BaseModel):
    email: str = Field(max_length=255)


class AuthMessage(BaseModel):
    message: str


class OtpRequest(BaseModel):
    otp_code: str = Field(pattern=r"^[0-9]{6}$")


class RegisterRequest(EmailRequest, OtpRequest):
    username: str = Field(min_length=3, max_length=50)
    password: str = Field(min_length=8, max_length=128)
    confirm_password: str = Field(max_length=128)


class NewPassword(BaseModel):
    new_password: str = Field(min_length=8, max_length=128)
    confirm_password: str = Field(max_length=128)


class ChangePasswordRequest(NewPassword, OtpRequest):
    current_password: str | None = Field(default=None, max_length=128)
    new_username: str | None = Field(default=None, max_length=50)


class ResetPasswordRequest(NewPassword):
    token: str = Field(min_length=1, max_length=256)


class LoginRequest(BaseModel):
    username: str = Field(..., min_length=1, max_length=120)
    password: str = Field(..., min_length=1, max_length=128)


class AuthProvidersResponse(BaseModel):
    google: bool
    facebook: bool
