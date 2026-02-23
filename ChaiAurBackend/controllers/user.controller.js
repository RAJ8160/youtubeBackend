import { User } from "../models/user.model.js";
import ApiError from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import {  asyncHandler } from "../utils/asyncHandler.js";
import { uploadOnCloudinary } from "../utils/cloudinary.js";
import jwt from "jsonwebtoken"

const registerUser = asyncHandler(async (req,res)=>{
       //get user details from frontend
       //validation -not empty
       //check if user already exsists:username,email
       //check for images ,check for avtar
       //upload them to cloudinary,avtar
       //create user object - create entry in db 
       //remove password and refreshtoken field from response
       //check for user creation
       //return response

       const {fullName,email,userName,password} = req.body

       if(
        [fullName,email,userName,password].some((field)=>field?.trim() === "")
       ){
        throw new ApiError(400,"All Fields are required");
       }

       const existedUser  = await User.findOne({
        $or:[{userName},{email}]
       })

       if(existedUser){
        throw new ApiError(409,"User with Email or userName already exists!")
       }
       console.log("Req Files : ",req.files);
       const avtarLocalPath = req.files?.avatar[0]?.path;
       const coverImageLocalPath = req.files?.coverImage[0]?.path;

       if(!avtarLocalPath){
        throw new ApiError(400,"Avatar file is Required");
       }

       const avatar = await uploadOnCloudinary(avtarLocalPath)
       const coverImage = await uploadOnCloudinary(coverImageLocalPath)

       if(!avatar){
        throw new ApiError(400,"Avatar file is required!");
       }

       const User1 = await User.create({
        fullName,
        avatar:avatar.url,
        coverImage:coverImage?.url || "",
        email,
        password,
        userName:userName.toLowerCase()
       })

    const createUser = await User.findById(User1._id).select("-password -refreshToken")

    if(!createUser){
        throw new ApiError(500,"Something went wrong while register user");
    }

    return res.status(201).json(
        new ApiResponse(200,createUser,"User registterd Successfully")
    )
} )

const generateAccessAndRefreshtokens = async (userId) =>{
    try {
        const user = await User.findById(userId)
        const accessToken = user.generateAccessToken();
        const refreshToken = user.generateRefreshToken();

        user.refreshToken = refreshToken;
        await user.save({validateBeforeSave:false})

        return{accessToken,refreshToken}
    } catch (error) {
        throw new ApiError(500,"Something went wrong generating refresh and access token");
    }
}
const logInUser = asyncHandler(async (req,res)=>{
    //Get Data from user
    //Validate user
    //user exist or not
    //set in refreshToken field


    //req body -> data
    //userName or email
    //find the user
    //password check
    //access and refresh token
    //send cookie

    const {email,userName,password} = req.body

    if(!userName && !email){
        throw new ApiError(400,"userName or email is required")
    }

    const user = await User.findOne({
        $or:[{userName},{email}]
    })

    if(!user){
        throw new ApiError(404,"User does not exsits")
    }

    //User is mongodb model it has mongodb methods

    const isPasswordValid = await user.isPasswordCorrect(password)

    if(!isPasswordValid){
        throw new ApiError(401,"Invalid user credentials")
    }

    const {accessToken,refreshToken} = await generateAccessAndRefreshtokens(user._id);

    const logedInUser = await User.findById(user._id).select("-password -refreshToken")

    const options = {
        httpOnly:true,
        secure:true//modified only through server
    }

    return res
     .status(200)
    .cookie("accessToken",accessToken,options)
    .cookie("refreshToken",refreshToken,options)
    .json(
        new ApiResponse(
            200,
            {
                user:logedInUser,accessToken,refreshToken
            },
            "User logged in Successfully"
        )
    )
})

const logOutUser = asyncHandler(async (req,res)=>{
    await User.findByIdAndUpdate(
        req.user._id,
        {
            $set:{
                refreshToken:undefined
            }
        },{
            new:true
        }
    )

    const options = {
        httpOnly:true,
        secure:true
    }

    return res
    .status(200)
    .clearCookie("accessToken",options)
    .clearCookie("refreshToken",options)
    .json(
        new ApiResponse(200,{},"User LoggedOut Successfully!")
    )
})

const refreshAccessToken = asyncHandler(async (req,res)=>{
    const incomingRefreshToken = req.cookies.refreshToken || req.body.refreshToken

    if(!incomingRefreshToken){
        throw new ApiError(401,"Unauthorized request");
    }
    try {
       const decodedToken =  jwt.verify(incomingRefreshToken,process.env.REFRESH_TOKEN_SECRET)

       const user = await User.findById(decodedToken?._id)

       if(!user){
        throw new ApiError(401,"Invalid refresh token")
       }

       if(incomingRefreshToken!=user?.refreshToken){
        throw new ApiError(401,"Refresh token is expired or used")
       }

       const options = {
        httpOnly:true,
        secure:true
       }

       const {accessToken,newRefreshToken} = await generateAccessAndRefreshtokens(user._id)

       return res
       .status(200)
       .cookie("accessToken",accessToken,options)
       .cookie("refreshToken",newRefreshToken,options)
       .json(
        new ApiResponse(
            200,
            {accessToken,refreshToken:newRefreshToken},
            "Access token refreshed"
        )
       )
    } catch (error) {
        throw new ApiError(401,error?.message||"Invalid refresh token")
    }
})

const changeCurrentPassword = asyncHandler(async (req,res)=>{
    const {oldPassword , newPassword}= req.body

    const user = await User.findById(req.user?._id)

    const isPasswordCorrect = await user.isPasswordCorrect(oldPassword)

    if(!isPasswordCorrect){
        throw new ApiError(400,"Invalid old Password")
    }

    user.password = newPassword

    await user.save({validateBeforeSave:false})

    return res.status(200).json(new ApiResponse(200,{},"Password changed Successfully"))
})

const getCurrentUser = asyncHandler(async (req,res)=>{
    const user = req.user
    
    if(!user){
        throw new ApiError(401,"unAuthorised User access")
    }
    return res.
    status(200).
    json(new ApiResponse(200,user,"Current User fetched successfully"))

})
const updateAccountDetails = asyncHandler(async (req,res)=>{
    const {fullName,email} = req.body

    if(!fullName || !email){
        throw new ApiError(400,"All Fields are required!")
    }

    const user = User.findByIdAndUpdate(
        req.user?._id,
        {
            $set:{
                fullName,
                email
            }
        },
        {new:true}
    ).select("-password")

    return res.
    status(200)
    .json(new ApiResponse(200,user,"Account details updated successfully"))
})

const updateUserAvatar = asyncHandler(async (req,res)=>{
    console.log("Req Files : ",req.file);
    const avatarLocalPath = req.file?.path

    if(!avatarLocalPath){
        throw new ApiError(400,"Avatar File is missing")
    }

    const avatar = await uploadOnCloudinary(avatarLocalPath)

    if(!avatar){
        throw new ApiError(400,"Error while uploading on avatar")
    }

    const user = await User.findByIdAndUpdate(
        req.user?._id,
        {
            $set:{
                avatar:avatar.url
            }
        },
        {
            new:true
        }
    ).select("-password");

    return res.status(200)
    .json(new ApiResponse(200,user,"AvatarImage updated Successfully"));
})
const updateCoverImage = asyncHandler(async (req,res)=>{
    const coverImageLocalPath = req.file?.path

    if(!coverImageLocalPath){
        throw new ApiError(400,"Cover Image File is missing")
    }

    const coverImage = await uploadOnCloudinary(coverImageLocalPath)

    if(!coverImage){
        throw new ApiError(400,"Error while uploading on coverImage")
    }

    const user = await User.findByIdAndUpdate(
        req.user?._id,
        {
            $set:{
                coverImage:coverImage.url
            }
        },
        {
            new:true
        }
    ).select("-password");

    return res.status(200)
    .json(new ApiResponse(200,user,"CoverImage updated Successfully"));
})
export {registerUser,logInUser,logOutUser,refreshAccessToken,changeCurrentPassword,getCurrentUser,updateAccountDetails,updateUserAvatar,updateCoverImage}