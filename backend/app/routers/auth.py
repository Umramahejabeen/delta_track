"""Delta Track - Authentication Router"""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from app.database import get_db
from app.models.user import User
from app.models.product import Product
from app.schemas.user import UserCreate, UserLogin, UserResponse, UserUpdate, Token, PasswordChange
from app.services.auth import get_password_hash, create_access_token, authenticate_user, get_current_user, verify_password

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.post("/register", response_model=Token, status_code=status.HTTP_201_CREATED)
async def register(user_data: UserCreate, db: AsyncSession = Depends(get_db)):
    existing = await db.execute(select(User).where(User.email == user_data.email))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Email already registered")
    existing = await db.execute(select(User).where(User.username == user_data.username))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Username already taken")
    db_user = User(email=user_data.email, username=user_data.username, hashed_password=get_password_hash(user_data.password), full_name=user_data.full_name, alert_email=user_data.email)
    db.add(db_user)
    await db.flush()
    await db.refresh(db_user)
    access_token = create_access_token(data={"sub": str(db_user.id), "email": db_user.email})
    return Token(access_token=access_token, user=UserResponse(id=db_user.id, email=db_user.email, username=db_user.username, full_name=db_user.full_name, is_active=db_user.is_active, is_verified=db_user.is_verified, alert_email=db_user.alert_email, created_at=db_user.created_at, product_count=0))


@router.post("/login", response_model=Token)
async def login(user_data: UserLogin, db: AsyncSession = Depends(get_db)):
    user = await authenticate_user(db, user_data.email, user_data.password)
    if not user:
        raise HTTPException(status_code=401, detail="Invalid email or password", headers={"WWW-Authenticate": "Bearer"})
    result = await db.execute(select(func.count(Product.id)).where(Product.user_id == user.id))
    product_count = result.scalar() or 0
    access_token = create_access_token(data={"sub": str(user.id), "email": user.email})
    return Token(access_token=access_token, user=UserResponse(id=user.id, email=user.email, username=user.username, full_name=user.full_name, is_active=user.is_active, is_verified=user.is_verified, alert_email=user.alert_email, created_at=user.created_at, product_count=product_count))


@router.get("/me", response_model=UserResponse)
async def get_profile(current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(func.count(Product.id)).where(Product.user_id == current_user.id))
    product_count = result.scalar() or 0
    return UserResponse(id=current_user.id, email=current_user.email, username=current_user.username, full_name=current_user.full_name, is_active=current_user.is_active, is_verified=current_user.is_verified, alert_email=current_user.alert_email, created_at=current_user.created_at, product_count=product_count)


@router.put("/me", response_model=UserResponse)
async def update_profile(update_data: UserUpdate, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    if update_data.full_name is not None:
        current_user.full_name = update_data.full_name
    if update_data.alert_email is not None:
        current_user.alert_email = update_data.alert_email
    if update_data.username is not None:
        existing = await db.execute(select(User).where(User.username == update_data.username, User.id != current_user.id))
        if existing.scalar_one_or_none():
            raise HTTPException(status_code=400, detail="Username already taken")
        current_user.username = update_data.username
    await db.flush()
    await db.refresh(current_user)
    result = await db.execute(select(func.count(Product.id)).where(Product.user_id == current_user.id))
    product_count = result.scalar() or 0
    return UserResponse(id=current_user.id, email=current_user.email, username=current_user.username, full_name=current_user.full_name, is_active=current_user.is_active, is_verified=current_user.is_verified, alert_email=current_user.alert_email, created_at=current_user.created_at, product_count=product_count)


@router.post("/change-password")
async def change_password(data: PasswordChange, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    if not verify_password(data.current_password, current_user.hashed_password):
        raise HTTPException(status_code=400, detail="Incorrect current password")
    current_user.hashed_password = get_password_hash(data.new_password)
    await db.flush()
    return {"message": "Password changed successfully"}
