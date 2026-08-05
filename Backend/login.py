import os
import sys
import json
import hashlib
import uuid
import datetime
import random
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from typing import Optional, Dict
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from dotenv import load_dotenv

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8")

load_dotenv(override=True)

app = FastAPI(
    title="AD.ai Authentication API",
    description="Backend Authentication API for AD.ai Chatbot (JSON Storage & Email OTP)",
    version="1.1.0"
)

# Enable CORS for local development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# User Directory for JSON Storage
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
USER_DIR = os.path.join(BASE_DIR, "User")
USERS_JSON_FILE = os.path.join(USER_DIR, "users.json")

# In-Memory OTP Store: { email_lower: { "otp": "123456", "expires_at": timestamp, "purpose": "register" } }
PENDING_OTPS: Dict[str, dict] = {}

def ensure_user_dir():
    """Creates the User directory if it does not exist."""
    if not os.path.exists(USER_DIR):
        os.makedirs(USER_DIR, exist_ok=True)

def load_users() -> Dict[str, dict]:
    """Loads users dictionary indexed by email (lowercase) from users.json."""
    ensure_user_dir()
    if not os.path.exists(USERS_JSON_FILE):
        return {}
    try:
        with open(USERS_JSON_FILE, "r", encoding="utf-8") as f:
            data = json.load(f)
            if isinstance(data, dict):
                return data
            elif isinstance(data, list):
                return {u["email"].lower(): u for u in data if "email" in u}
            return {}
    except Exception as e:
        print(f"Error loading users.json: {e}")
        return {}

def save_users(users_dict: Dict[str, dict]):
    """Saves the master users dictionary to users.json formatted nicely."""
    ensure_user_dir()
    with open(USERS_JSON_FILE, "w", encoding="utf-8") as f:
        json.dump(users_dict, f, indent=4, ensure_ascii=False)

def save_individual_user_file(user_data: dict):
    """Saves an individual JSON file for a user inside User folder."""
    ensure_user_dir()
    user_file = os.path.join(USER_DIR, f"{user_data['id']}.json")
    with open(user_file, "w", encoding="utf-8") as f:
        json.dump(user_data, f, indent=4, ensure_ascii=False)

def hash_password(password: str) -> str:
    return hashlib.sha256(password.encode('utf-8')).hexdigest()

def send_otp_email(to_email: str, otp: str, purpose: str = "verification") -> tuple[bool, str]:
    """
    Sends an OTP code via SMTP to the recipient email.
    If SMTP credentials are not configured in .env, prints to console and returns (False, error_msg).
    """
    load_dotenv(override=True)
    smtp_server = os.getenv("SMTP_SERVER", "smtp.gmail.com").strip()
    smtp_port = int(os.getenv("SMTP_PORT", "587"))
    smtp_email = os.getenv("SMTP_EMAIL", "").strip()
    smtp_password = os.getenv("SMTP_PASSWORD", "").strip()

    print(f"\n=======================================================")
    print(f" [OTP GENERATED] Email: {to_email}")
    print(f" [OTP CODE]      : {otp}")
    print(f" [PURPOSE]       : {purpose}")
    print(f"=======================================================\n")

    if not smtp_email or not smtp_password:
        msg = "SMTP_EMAIL or SMTP_PASSWORD not set in Backend/.env."
        print(f"[INFO] {msg}")
        print(f"[INFO] OTP Code generated for testing: {otp}")
        print("[INFO] To receive real emails, set SMTP_EMAIL and SMTP_PASSWORD in Backend/.env.\n")
        return False, msg

    try:
        msg = MIMEMultipart("alternative")
        msg["Subject"] = f"AD.ai Verification Code: {otp}"
        msg["From"] = f"AD.ai Assistant <{smtp_email}>"
        msg["To"] = to_email

        html_content = f"""
        <html>
          <body style="font-family: 'Inter', Arial, sans-serif; background-color: #0d1117; color: #e6edf3; padding: 30px;">
            <div style="max-width: 500px; margin: 0 auto; background: #161b22; border: 1px solid #30363d; border-radius: 12px; padding: 30px; box-shadow: 0 8px 24px rgba(0,0,0,0.5);">
              <div style="text-align: center; margin-bottom: 20px;">
                <h2 style="color: #38bdf8; margin: 0; font-size: 24px;">AD.ai Verification Code</h2>
                <p style="color: #8b949e; font-size: 14px; margin-top: 5px;">Use this OTP to complete your {purpose}</p>
              </div>
              <div style="background: #0d1117; border: 1px dashed #38bdf8; border-radius: 8px; padding: 20px; text-align: center; margin: 25px 0;">
                <span style="font-size: 36px; font-weight: 800; letter-spacing: 8px; color: #7dd3fc;">{otp}</span>
              </div>
              <p style="color: #8b949e; font-size: 13px; text-align: center; margin-bottom: 5px;">This code will expire in <strong>10 minutes</strong>. Do not share this code with anyone.</p>
              <hr style="border: 0; border-top: 1px solid #30363d; margin: 25px 0;" />
              <p style="color: #484f58; font-size: 12px; text-align: center; margin: 0;">AD.ai Intelligent Assistant &bull; Powered by Antigravity Engine</p>
            </div>
          </body>
        </html>
        """
        msg.attach(MIMEText(html_content, "html"))

        if smtp_port == 465:
            with smtplib.SMTP_SSL(smtp_server, smtp_port, timeout=15) as server:
                server.login(smtp_email, smtp_password)
                server.sendmail(smtp_email, to_email, msg.as_string())
        else:
            with smtplib.SMTP(smtp_server, smtp_port, timeout=15) as server:
                server.starttls()
                server.login(smtp_email, smtp_password)
                server.sendmail(smtp_email, to_email, msg.as_string())

        print(f"[SUCCESS] OTP email successfully sent to {to_email} via {smtp_server}")
        return True, "Email sent successfully."
    except smtplib.SMTPAuthenticationError as e:
        err_msg = "SMTP authentication failed. If using Gmail, make sure to use a 16-character Google App Password."
        print(f"[ERROR] {err_msg}: {e}")
        return False, err_msg
    except Exception as e:
        err_msg = f"SMTP Email Sending Failed: {str(e)}"
        print(f"[ERROR] {err_msg}")
        return False, err_msg

# --- Models ---
class RegisterRequest(BaseModel):
    name: str
    email: str
    password: str
    otp: Optional[str] = None

class LoginRequest(BaseModel):
    email: str
    password: str
    otp: Optional[str] = None

class SendOtpRequest(BaseModel):
    email: str
    purpose: Optional[str] = "verification"  # "register", "login", "forgot"
    password: Optional[str] = None

class VerifyOtpRequest(BaseModel):
    email: str
    otp: str

class ForgotPasswordRequest(BaseModel):
    email: str

class VerifyTokenRequest(BaseModel):
    token: str

# --- Endpoints ---
@app.get("/api/health")
def health_check():
    smtp_email = os.getenv("SMTP_EMAIL", "").strip()
    return {
        "status": "healthy",
        "service": "AD.ai Auth API with Email OTP",
        "smtp_configured": bool(smtp_email),
        "storage": "JSON",
        "user_dir": USER_DIR
    }

@app.post("/api/send-otp")
def send_otp_endpoint(req: SendOtpRequest):
    email = req.email.strip().lower()
    purpose = req.purpose or "verification"

    if not email:
        raise HTTPException(status_code=400, detail="Email address is required.")

    users = load_users()

    if purpose == "register" and email in users:
        raise HTTPException(status_code=400, detail="Email is already registered. Please sign in.")

    if purpose == "login":
        if email not in users:
            raise HTTPException(status_code=404, detail="No account found with this email.")
        if req.password:
            user_record = users[email]
            if user_record.get("password_hash") != hash_password(req.password):
                raise HTTPException(status_code=401, detail="Invalid email or password.")

    # Generate 6-digit OTP
    otp = f"{random.randint(100000, 999999)}"
    now_ts = datetime.datetime.now(datetime.timezone.utc).timestamp()
    expires_at = now_ts + 600  # Valid for 10 minutes

    PENDING_OTPS[email] = {
        "otp": otp,
        "expires_at": expires_at,
        "purpose": purpose
    }

    smtp_sent, smtp_msg = send_otp_email(email, otp, purpose)

    resp = {
        "success": True,
        "message": f"Verification code sent to {email}." if smtp_sent else f"OTP generated. Notice: {smtp_msg}",
        "email": email,
        "smtp_sent": smtp_sent,
        "smtp_msg": smtp_msg
    }
    if not smtp_sent:
        resp["dev_otp"] = otp
    return resp

@app.post("/api/verify-otp")
def verify_otp_endpoint(req: VerifyOtpRequest):
    email = req.email.strip().lower()
    otp_input = req.otp.strip()

    if not email or not otp_input:
        raise HTTPException(status_code=400, detail="Email and OTP are required.")

    record = PENDING_OTPS.get(email)
    if not record:
        raise HTTPException(status_code=400, detail="No OTP requested or code expired. Please resend OTP.")

    now_ts = datetime.datetime.now(datetime.timezone.utc).timestamp()
    if now_ts > record["expires_at"]:
        PENDING_OTPS.pop(email, None)
        raise HTTPException(status_code=400, detail="OTP code has expired. Please click resend to get a new code.")

    if record["otp"] != otp_input:
        raise HTTPException(status_code=400, detail="Incorrect OTP code. Please check your email and try again.")

    return {
        "success": True,
        "valid": True,
        "message": "OTP verified successfully!"
    }

@app.post("/api/register")
def register_user(req: RegisterRequest):
    email = req.email.strip().lower()
    name = req.name.strip()
    password = req.password
    otp_input = req.otp.strip() if req.otp else None

    if not name or not email or not password:
        raise HTTPException(status_code=400, detail="All fields are required.")

    if len(password) < 4:
        raise HTTPException(status_code=400, detail="Password must be at least 4 characters long.")

    users = load_users()
    if email in users:
        raise HTTPException(status_code=400, detail="Email is already registered. Please sign in.")

    # Require OTP Verification
    if not otp_input:
        raise HTTPException(status_code=400, detail="Email OTP verification is required.")

    record = PENDING_OTPS.get(email)
    if not record:
        raise HTTPException(status_code=400, detail="No OTP requested or session expired. Please resend OTP.")

    now_ts = datetime.datetime.now(datetime.timezone.utc).timestamp()
    if now_ts > record["expires_at"]:
        PENDING_OTPS.pop(email, None)
        raise HTTPException(status_code=400, detail="OTP has expired. Please request a new OTP.")

    if record["otp"] != otp_input:
        raise HTTPException(status_code=400, detail="Invalid OTP code. Please check your email.")

    # Clear OTP after successful use
    PENDING_OTPS.pop(email, None)

    user_id = str(uuid.uuid4())
    pw_hash = hash_password(password)
    created_at = datetime.datetime.now(datetime.timezone.utc).isoformat()

    user_record = {
        "id": user_id,
        "name": name,
        "email": email,
        "password_hash": pw_hash,
        "created_at": created_at,
        "email_verified": True
    }

    users[email] = user_record
    save_users(users)
    save_individual_user_file(user_record)

    token = f"token_{user_id}_{hash_password(user_id)[:16]}"
    return {
        "success": True,
        "message": "Account created and email verified successfully!",
        "token": token,
        "user": {
            "id": user_id,
            "name": name,
            "email": email
        }
    }

@app.post("/api/login")
def login_user(req: LoginRequest):
    email = req.email.strip().lower()
    password = req.password
    otp_input = req.otp.strip() if req.otp else None

    if not email or not password:
        raise HTTPException(status_code=400, detail="Email and password are required.")

    users = load_users()
    if email not in users:
        raise HTTPException(status_code=401, detail="Invalid email or password.")

    user_record = users[email]
    pw_hash = hash_password(password)

    if user_record.get("password_hash") != pw_hash:
        raise HTTPException(status_code=401, detail="Invalid email or password.")

    # Check OTP requirement for Login
    if not otp_input:
        # Step 1: Send OTP to email
        otp = f"{random.randint(100000, 999999)}"
        now_ts = datetime.datetime.now(datetime.timezone.utc).timestamp()
        expires_at = now_ts + 600

        PENDING_OTPS[email] = {
            "otp": otp,
            "expires_at": expires_at,
            "purpose": "login"
        }

        smtp_sent, smtp_msg = send_otp_email(email, otp, "login")

        resp = {
            "requires_otp": True,
            "message": f"Verification code sent to {email}. Please enter the OTP to complete login." if smtp_sent else f"OTP generated. Notice: {smtp_msg}",
            "email": email,
            "smtp_sent": smtp_sent,
            "smtp_msg": smtp_msg
        }
        if not smtp_sent:
            resp["dev_otp"] = otp
        return resp

    # Step 2: Validate submitted OTP
    record = PENDING_OTPS.get(email)
    if not record:
        raise HTTPException(status_code=400, detail="No OTP requested or session expired. Please sign in again.")

    now_ts = datetime.datetime.now(datetime.timezone.utc).timestamp()
    if now_ts > record["expires_at"]:
        PENDING_OTPS.pop(email, None)
        raise HTTPException(status_code=400, detail="OTP code expired. Please request a new code.")

    if record["otp"] != otp_input:
        raise HTTPException(status_code=400, detail="Invalid OTP code. Please check your email.")

    # Clear OTP
    PENDING_OTPS.pop(email, None)

    user_id = user_record["id"]
    token = f"token_{user_id}_{hash_password(user_id)[:16]}"

    return {
        "success": True,
        "message": "Login and OTP verification successful!",
        "token": token,
        "user": {
            "id": user_id,
            "name": user_record["name"],
            "email": user_record["email"]
        }
    }

@app.post("/api/forgot-password")
def forgot_password(req: ForgotPasswordRequest):
    email = req.email.strip().lower()
    if not email:
        raise HTTPException(status_code=400, detail="Email is required.")

    users = load_users()
    if email not in users:
        raise HTTPException(status_code=404, detail="No user registered with this email address.")

    otp = f"{random.randint(100000, 999999)}"
    now_ts = datetime.datetime.now(datetime.timezone.utc).timestamp()
    expires_at = now_ts + 600

    PENDING_OTPS[email] = {
        "otp": otp,
        "expires_at": expires_at,
        "purpose": "password reset"
    }

    smtp_sent, smtp_msg = send_otp_email(email, otp, "password reset")

    resp = {
        "success": True,
        "message": f"Password reset OTP sent to {email}." if smtp_sent else f"OTP generated. Notice: {smtp_msg}",
        "email": email,
        "smtp_sent": smtp_sent,
        "smtp_msg": smtp_msg
    }
    if not smtp_sent:
        resp["dev_otp"] = otp
    return resp

@app.post("/api/verify")
def verify_token(req: VerifyTokenRequest):
    token = req.token
    if not token or not token.startswith("token_"):
        raise HTTPException(status_code=401, detail="Invalid session token.")

    parts = token.split("_")
    if len(parts) < 3:
        raise HTTPException(status_code=401, detail="Malformed session token.")

    target_user_id = parts[1]
    users = load_users()

    for user_record in users.values():
        if user_record.get("id") == target_user_id:
            return {
                "valid": True,
                "user": {
                    "id": user_record["id"],
                    "name": user_record["name"],
                    "email": user_record["email"]
                }
            }

    raise HTTPException(status_code=401, detail="User account not found.")

if __name__ == "__main__":
    import uvicorn
    host = os.getenv("HOST", "127.0.0.1")
    port = int(os.getenv("AUTH_PORT", "8001"))
    print(f"Starting AD.ai Auth Backend (JSON mode) on http://{host}:{port}")
    uvicorn.run("login:app", host=host, port=port, reload=True)

