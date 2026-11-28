import express from "express";

import {addReview,deleteReview,getAllReviews} from "../controllers/reviewController.js";
 
import {verifyAuth} from "../middlewares/auth.js";

import {verifyRole} from "../middlewares/role.js";

const router=express.Router();

router.get("/",verifyAuth,verifyRole("admin"),getAllReviews);

router.post("/:id", verifyAuth, addReview);
router.delete("/:id",verifyRole("admin"),deleteReview);

export default router;