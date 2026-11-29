import express from "express";

import {addReview,deleteReview,getAllReviews} from "../controllers/reviewController.js";
 
import {verifyAuth} from "../middlewares/auth.js";

import {verifyRole} from "../middlewares/role.js";

const router=express.Router();

router.get("/",verifyAuth,verifyRole("admin"),getAllReviews);

router.post("/recipe/:recipeId/", verifyAuth, verifyRole("admin"),addReview);


router.delete("/recipe/:recipeId/:reviewId", verifyAuth, verifyRole("admin"),deleteReview);

export default router;