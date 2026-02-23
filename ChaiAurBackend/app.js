import express from "express"
import connectDB from "./db.js"
import cors from "cors"
import cookieParser from "cookie-parser"
import router from "./routes/user.route.js"

const app = express()
connectDB()

app.use(cors({
    origin:process.env.CORS_ORIGIN,
    credentials:true
}))
app.use(express.json())
app.use(express.urlencoded({extended:true}))
app.use(express.static("public"))
app.use(cookieParser())

app.use("/api/v1/users",router)
app.listen(8000,()=>{
    console.log(`Server Connected At Port 8000`);
})