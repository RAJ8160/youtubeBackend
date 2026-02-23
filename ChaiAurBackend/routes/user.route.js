import { Router } from "express";
import { logInUser, logOutUser, registerUser, refreshAccessToken, getCurrentUser, updateUserAvatar, updateCoverImage } from "../controllers/user.controller.js";
import multer from "multer";
import { verifyJWT } from "../middlewares/auth.middleware.js";
const upload = multer({ dest: "public/temp" });
const router = Router()

router.route("/register").post(upload.fields([{
    name: "avatar"
    , maxCount: 1
},
{
    name: "coverImage",
    maxCount: 1
}]),
    registerUser)

router.route("/login").post(logInUser)

//Secure Route
router.route("/logout").post(verifyJWT,logOutUser)
router.route("/refresh-token").post(refreshAccessToken)
router.route("/currentUser").get(verifyJWT,getCurrentUser)
router.route("/updateAvatar").patch(verifyJWT,upload.single("avatar"),updateUserAvatar)
router.route("/updateCoverImage").patch(verifyJWT,upload.single("coverImage"),updateCoverImage)
export default router