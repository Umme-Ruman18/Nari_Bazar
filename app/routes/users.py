import os



import cloudinary

import cloudinary.uploader

from dotenv import load_dotenv
from pwdlib import PasswordHash

from fastapi import (

    APIRouter,

    Depends,

    File,

    Form,

    HTTPException,

    UploadFile,

)

from sqlalchemy.orm import Session



from app.database import get_db

from app.models.user import User

from app.models.user_profile import UserProfile

from app.schemas.user_schema import UserRegisterSchema





password_hasher = PasswordHash.recommended()


load_dotenv(override=True)





# ============================================================

# CLOUDINARY CONFIGURATION

# ============================================================



cloudinary.config(

    cloud_name=os.getenv("CLOUDINARY_CLOUD_NAME", "").strip(),

    api_key=os.getenv("CLOUDINARY_API_KEY", "").strip(),

    api_secret=os.getenv("CLOUDINARY_API_SECRET", "").strip(),

    secure=True,

)





router = APIRouter()





# ============================================================

# HELPER: GET USER PROFILE PHOTO

# ============================================================



def get_profile_photo_url(

    db: Session,

    user_id: int

):

    profile = (

        db.query(UserProfile)

        .filter(UserProfile.user_id == user_id)

        .first()

    )



    if not profile:

        return None



    return profile.profile_photo_url





# ============================================================

# HELPER: COMMON USER RESPONSE

# ============================================================



def user_response(

    db: Session,

    user: User

):

    profile_photo_url = get_profile_photo_url(

        db,

        user.id

    )



    return {

        "id": user.id,

        "full_name": user.full_name,

        "email": user.email,

        "phone": user.phone,

        "city": user.city,



        # Main database field

        "profile_photo_url": profile_photo_url,



        # Alias for existing frontend code

        "profile_image": profile_photo_url,

    }





# ============================================================

# REGISTER USER

# ============================================================



@router.post("/register")

def register_user(

    data: UserRegisterSchema,

    db: Session = Depends(get_db)

):



    clean_name = data.full_name.strip()

    clean_email = str(data.email).strip().lower()

    clean_phone = data.phone.strip()



    # --------------------------------------------------------

    # VALIDATIONS

    # --------------------------------------------------------



    if not clean_name:

        raise HTTPException(

            status_code=400,

            detail="Full name is required."

        )



    if not clean_phone:

        raise HTTPException(

            status_code=400,

            detail="Phone number is required."

        )



    if not clean_phone.isdigit():

        raise HTTPException(

            status_code=400,

            detail="Phone number must contain only digits."

        )



    if len(clean_phone) != 10:

        raise HTTPException(

            status_code=400,

            detail="Phone number must contain exactly 10 digits."

        )



    # --------------------------------------------------------

    # CHECK EMAIL

    # --------------------------------------------------------



    existing_user = (

        db.query(User)

        .filter(User.email == clean_email)

        .first()

    )



    if existing_user:

        raise HTTPException(

            status_code=400,

            detail="Email already registered."

        )



    # --------------------------------------------------------

    # CHECK PHONE

    # --------------------------------------------------------



    existing_phone = (

        db.query(User)

        .filter(User.phone == clean_phone)

        .first()

    )



    if existing_phone:

        raise HTTPException(

            status_code=400,

            detail="Phone number already registered."

        )



    # --------------------------------------------------------

    # CREATE USER

    # --------------------------------------------------------



    hashed_password = password_hasher.hash(data.password)

    user = User(

        full_name=clean_name,

        email=clean_email,

        phone=clean_phone,

        password_hash=hashed_password,

        otp=""

    )



    db.add(user)

    db.commit()

    db.refresh(user)



    return {

        "success": True,

        "message": "User registered successfully",

        "user_id": user.id,

        "user": user_response(

            db,

            user

        ),

    }





# ============================================================

# GET USER BY ID

# ============================================================



@router.get("/{user_id}")

def get_user(

    user_id: int,

    db: Session = Depends(get_db)

):



    user = (

        db.query(User)

        .filter(User.id == user_id)

        .first()

    )



    if not user:

        raise HTTPException(

            status_code=404,

            detail="User not found."

        )



    return user_response(

        db,

        user

    )





# ============================================================

# GET USER BY PHONE

# ============================================================



@router.get("/phone/{phone}")

def get_user_by_phone(

    phone: str,

    db: Session = Depends(get_db)

):



    clean_phone = phone.strip()



    user = (

        db.query(User)

        .filter(User.phone == clean_phone)

        .first()

    )



    if not user:

        raise HTTPException(

            status_code=404,

            detail="User not found."

        )



    return user_response(

        db,

        user

    )





# ============================================================

# UPDATE USER PROFILE

# ============================================================



@router.put("/{user_id}")

async def update_user(

    user_id: int,



    full_name: str | None = Form(default=None),



    email: str | None = Form(default=None),



    city: str | None = Form(default=None),



    profile_image: UploadFile | None = File(

        default=None

    ),



    db: Session = Depends(get_db),

):



    # --------------------------------------------------------

    # FIND USER

    # --------------------------------------------------------



    user = (

        db.query(User)

        .filter(User.id == user_id)

        .first()

    )



    if not user:

        raise HTTPException(

            status_code=404,

            detail="User not found."

        )



    # ========================================================

    # UPDATE FULL NAME

    # ========================================================



    if full_name is not None:



        clean_name = full_name.strip()



        if not clean_name:

            raise HTTPException(

                status_code=400,

                detail="Full name cannot be empty."

            )



        user.full_name = clean_name



    # ========================================================

    # UPDATE EMAIL

    # ========================================================



    if email is not None:



        clean_email = email.strip().lower()



        if not clean_email:

            raise HTTPException(

                status_code=400,

                detail="Email cannot be empty."

            )



        duplicate_email = (

            db.query(User)

            .filter(

                User.email == clean_email,

                User.id != user_id,

            )

            .first()

        )



        if duplicate_email:

            raise HTTPException(

                status_code=400,

                detail="Email already registered."

            )



        user.email = clean_email



    # ========================================================

    # CITY

    # ========================================================



    if city is not None:



        clean_city = city.strip()



        user.city = clean_city or None



    # ========================================================

    # CURRENT PROFILE PHOTO

    # ========================================================



    profile_photo_url = get_profile_photo_url(

        db,

        user_id

    )



    # ========================================================

    # PROFILE IMAGE UPLOAD

    # ========================================================



    if profile_image is not None:



        # ----------------------------------------------------

        # VALIDATE FILE TYPE

        # ----------------------------------------------------



        allowed_content_types = {

            "image/jpeg",

            "image/jpg",

            "image/png",

            "image/webp",

        }



        if profile_image.content_type not in allowed_content_types:

            raise HTTPException(

                status_code=400,

                detail="Only PNG, JPG, and JPEG images are allowed."

            )



        # ----------------------------------------------------

        # READ IMAGE

        # ----------------------------------------------------



        image_bytes = await profile_image.read()



        if not image_bytes:

            raise HTTPException(

                status_code=400,

                detail="Uploaded profile image is empty."

            )



        # ----------------------------------------------------

        # FILE SIZE VALIDATION

        # ----------------------------------------------------



        max_size = 5 * 1024 * 1024



        if len(image_bytes) > max_size:

            raise HTTPException(

                status_code=400,

                detail="Profile image must be smaller than 5MB."

            )



        # ----------------------------------------------------

        # CHECK CLOUDINARY CONFIG

        # ----------------------------------------------------



        cloud_name = os.getenv(

            "CLOUDINARY_CLOUD_NAME",

            ""

        ).strip()



        api_key = os.getenv(

            "CLOUDINARY_API_KEY",

            ""

        ).strip()



        api_secret = os.getenv(

            "CLOUDINARY_API_SECRET",

            ""

        ).strip()



        if not cloud_name or not api_key or not api_secret:

            raise HTTPException(

                status_code=500,

                detail=(

                    "Cloudinary configuration is missing. "

                    "Check CLOUDINARY_CLOUD_NAME, "

                    "CLOUDINARY_API_KEY and "

                    "CLOUDINARY_API_SECRET in .env."

                )

            )



        # ----------------------------------------------------

        # UPLOAD TO CLOUDINARY

        # ----------------------------------------------------



        try:



            upload_result = cloudinary.uploader.upload(

                image_bytes,



                folder="nari_bazar/images/profiles",



                public_id=f"user_{user_id}_profile",



                overwrite=True,



                invalidate=True,



                resource_type="image",

            )



        except Exception as exc:



            print(

                "Cloudinary profile upload error:",

                repr(exc)

            )



            raise HTTPException(

                status_code=500,

                detail=(

                    "Unable to upload profile image to Cloudinary: "

                    f"{str(exc)}"

                )

            ) from exc



        # ----------------------------------------------------

        # GET CLOUDINARY URL

        # ----------------------------------------------------



        profile_photo_url = upload_result.get(

            "secure_url"

        )



        if not profile_photo_url:

            raise HTTPException(

                status_code=500,

                detail="Cloudinary did not return an image URL."

            )



        # ====================================================

        # FIND USER PROFILE ROW

        # ====================================================



        profile = (

            db.query(UserProfile)

            .filter(

                UserProfile.user_id == user_id

            )

            .first()

        )



        # ====================================================

        # UPDATE EXISTING PROFILE

        # ====================================================



        if profile:



            profile.profile_photo_url = (

                profile_photo_url

            )



        # ====================================================

        # CREATE NEW PROFILE

        # ====================================================



        else:



            profile = UserProfile(

                user_id=user_id,

                profile_photo_url=profile_photo_url,

            )



            db.add(profile)



    # ========================================================

    # SAVE EVERYTHING

    # ========================================================



    try:



        db.commit()



    except Exception as exc:



        db.rollback()



        print(

            "User profile database error:",

            repr(exc)

        )



        raise HTTPException(

            status_code=500,

            detail=(

                "Unable to save user profile in database: "

                f"{str(exc)}"

            )

        ) from exc



    # --------------------------------------------------------

    # REFRESH USER

    # --------------------------------------------------------



    db.refresh(user)



    # ========================================================

    # RETURN UPDATED USER

    # ========================================================



    return {

        "success": True,

        "message": "User profile updated successfully",



        "user": user_response(

            db,

            user

        ),

    }