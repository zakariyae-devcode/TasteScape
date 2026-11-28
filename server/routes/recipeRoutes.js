import express from "express";
import {
  getAllRecipes,
  getRecipeById,
  getMyRecipes,
  createRecipe,
  updateRecipe,
  deleteRecipe,
  updateRecipeStatus,
  getTopRatedRecipes,
} from "../controllers/recipeController.js";

import { verifyAuth } from "../middlewares/auth.js";
import { verifyRole } from "../middlewares/role.js";
import { upload } from "../middlewares/upload.js";

const router = express.Router();

// 1. مسارات القراءة الثابتة (قبل /:id)
router.get("/", getAllRecipes);
router.get("/topRated", getTopRatedRecipes);
router.get("/myRecipes", verifyAuth, verifyRole("admin"), getMyRecipes);

// 2. إنشاء وصفة وتحديث الحالة (مقتصرة على admin حسب ضبطك الحالي)
router.post("/", verifyAuth, verifyRole("admin"), upload.single("image"), createRecipe);
router.patch("/:id/status", verifyAuth, verifyRole("admin"), updateRecipeStatus);

// 3. تعديل وحذف وجلب وصفة واحدة حسب المعرّف
router.patch("/:id", verifyAuth, verifyRole("admin"), updateRecipe);
router.delete("/:id", verifyAuth, verifyRole("admin"), deleteRecipe);
router.get("/:id", getRecipeById);

export default router;