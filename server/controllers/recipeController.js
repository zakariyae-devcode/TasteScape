import { recipeValidation, updateRecipeValidation } from "../validation/recipeValidation.js";
import {
    createNewRecipeService,
    updateRecipeService,
    deleteRecipeService,
    getAllRecipesService,
    getRecipeByIdService,
    getMyRecipesService,
    updateRecipeStatusService,
    getTopRatedRecipesService,
   
} from "../service/recipeService.js";

import fs from "fs/promises";

// دالة مساعدة لتنظيف الملف المرفوع عند حدوث خطأ
const cleanupFile = async (file) => {
  if (file?.path) {
    await fs.unlink(file.path).catch(() => {});
  }
};

const parseArrayField = (value) => {
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean);
  }

  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return [];

    // إذا تم إرسال المصفوفة كـ JSON string داخل FormData
    if (trimmed.startsWith("[")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return parsed.map((item) => String(item).trim()).filter(Boolean);
        }
      } catch {
        // نكمل بالتحليل النصي إذا لم يكن JSON صالحاً
      }
    }

    return trimmed
      .split(/\r?\n|,/)
      .map((item) => item.trim())
      .filter(Boolean);
  }

  return [];
};
// 1. إنشاء وصفة جديدة
export const createRecipe = async (req, res) => {
  try {
    const ingredients = parseArrayField(req.body.ingredients);
    const instructions = parseArrayField(req.body.instructions);

    const payload = {
      ...req.body,
      ingredients,
      instructions,
    };

    const validationResult = recipeValidation.safeParse(payload);

    if (!validationResult.success) {
      if (req.file) await cleanupFile(req.file);
      const errorMessages = validationResult.error.errors.map((err) => err.message);
      return res.status(400).json({ errors: errorMessages });
    }

    const userId = req.user?.userId || req.user?.id || req.userId;

    if (!userId) {
      if (req.file) await cleanupFile(req.file);
      return res.status(401).json({ error: "Unauthorized; please log in first." });
    }

    const recipe = await createNewRecipeService(
      validationResult.data,
      req.file,
      userId
    );

    if (typeof clearRecipeCache === "function") {
      clearRecipeCache();
    }

    return res.status(201).json({
      message: "The recipe has been created successfully! 🍲",
      recipe,
    });
  } catch (error) {
    if (req.file) {
      try {
        await cleanupFile(req.file);
      } catch (cleanupErr) {
        console.error("Cleanup file error:", cleanupErr);
      }
    }
    console.error("Create recipe error:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
};

// 2. تحديث وصفة
export const updateRecipe = async (req, res) => {
    try {
        const recipeId = req.params.id;
        const userId = req.user?.userId || req.userId;
        const userRole = req.user?.role;

        const ingredients = parseArrayField(req.body.ingredients);
        const instructions = parseArrayField(req.body.instructions);

        const payload = {
          ...req.body,
          ingredients,
          instructions,
        };

        const validationResult = updateRecipeValidation.safeParse(req.body);
        if (!validationResult.success) {
            await cleanupFile(req.file);
            const errorMessages = validationResult.error.errors.map((err) => err.message);
            return res.status(400).json({ errors: errorMessages });
        }

        if (!userId) {
            await cleanupFile(req.file);
            return res.status(401).json({ error: "Unauthorized; please log in first." });
        }

        // استخدام الدالة المستوردة مباشرة بدون recipeService.
        const updatedRecipe = await updateRecipeService(
            recipeId,
            validationResult.data,
            req.file,
            userId,
            userRole
        );

        return res.status(200).json({
            message: "The recipe has been updated successfully! ✏️",
            recipe: updatedRecipe,
        });
        clearRecipeCache();

    } catch (error) {
        await cleanupFile(req.file);

        if (error.message === "RECIPE_NOT_FOUND") {
            return res.status(404).json({ error: "Recipe not found" });
        }
        if (error.message === "UNAUTHORIZED") {
            return res.status(403).json({ error: "You are not authorized to modify this recipe." });
        }

        console.error("Update recipe error:", error);
        return res.status(500).json({ error: "Internal server error" });
    }
};

// 3. حذف وصفة
export const deleteRecipe = async (req, res) => {
  try {
    const recipeId = req.params.id;
    const userId = req.user?.userId || req.userId;
    const userRole = req.user?.role;

    if (!userId) {
        return res.status(401).json({ error: "Unauthorized; please log in first." });
    }

    // استدعاء خدمة الحذف مباشرة
    await deleteRecipeService(recipeId, userId, userRole);

    return res.status(200).json({
      message: "The recipe has been deleted successfully 🗑️",
    });

  } catch (error) {
    if (error.message === "RECIPE_NOT_FOUND") {
        return res.status(404).json({ error: "Recipe not found" });
    }
    if (error.message === "UNAUTHORIZED") {
        return res.status(403).json({ error: "You are not authorized to delete this recipe" });
    }

    console.error("Delete recipe error:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
};

// 4. جلب جميع الوصفات مع الفلاتر والترقيم
export const getAllRecipes = async (req, res) => {
    try {
        const result = await getAllRecipesService(req.query);

        return res.status(200).json({
            success: true,
            currentPage: result.currentPage,
            totalPages: result.totalPages,
            totalRecipes: result.totalRecipes,
            count: result.recipes.length,
            recipes: result.recipes,
        });
    } 
    catch (error) {
        console.error("Get all recipes error:", error);
        return res.status(500).json({ error: "Internal server error" });
    }
};

// 5. جلب وصفة محددة عبر الـ ID
export const getRecipeById = async (req, res) => {
  try {
    const recipeId = req.params.id;
    const recipe = await getRecipeByIdService(recipeId);

    return res.status(200).json({
      success: true,
      recipe,
    });
  } catch (error) {
    if (error.message === "RECIPE_NOT_FOUND") {
        return res.status(404).json({ error: "Recipe not found" });
    }

    console.error("Get recipe by id error:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
};

export const getMyRecipes = async (req, res) => {
  try {
    const userId =
      req.user?.userId || req.user?.id || req.user?._id || req.userId;

    if (!userId) {
      return res.status(401).json({
        success: false,
        error: "Unauthorized; please log in first.",
      });
    }

    const result = await getMyRecipesService({
      userId,
      queryParams: req.query,
    });

    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    if (error.message === "INVALID_USER_ID") {
      return res.status(400).json({
        success: false,
        error: "معرّف المستخدم غير صالح",
      });
    }

    if (error.message === "INVALID_STATUS") {
      return res.status(400).json({
        success: false,
        error: 'قيمة status يجب أن تكون "مسودة" أو "منشورة"',
      });
    }

    console.error("Get my recipes error:", error);
    return res.status(500).json({
      success: false,
      error: "Internal server error",
    });
  }
};


export const updateRecipeStatus = async (req, res) => {
  try {
    const recipeId = req.params.id;
    const { status } = req.body;
    const userId = req.user?.userId || req.user?.id || req.userId;
    const userRole = req.user?.role;

    if (!userId) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const updatedRecipe = await updateRecipeStatusService({
      recipeId,
      status,
      userId,
      userRole,
    });

    return res.status(200).json({
      success: true,
      message: `تم تحديث حالة الوصفة إلى "${updatedRecipe.status}"`,
      recipe: updatedRecipe,
    });
  } catch (error) {
    if (error.message === "INVALID_RECIPE_ID") {
      return res.status(400).json({ error: "معرّف الوصفة غير صالح" });
    }
    if (error.message === "INVALID_STATUS") {
      return res.status(400).json({ error: 'الحالة يجب أن تكون "مسودة" أو "منشورة"' });
    }
    if (error.message === "RECIPE_NOT_FOUND") {
      return res.status(404).json({ error: "الوصفة غير موجودة" });
    }
    if (error.message === "FORBIDDEN_RECIPE_ACCESS") {
      return res.status(403).json({ error: "ليس لديك صلاحية لتعديل حالة هذه الوصفة" });
    }

    console.error("Update recipe status error:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
};


export const getTopRatedRecipes = async (req, res) => {
  try {
    const data = await getTopRatedRecipesService(req.query);

    return res.status(200).json({
      success: true,
      ...data,
    });
  } catch (error) {
    console.error("Get top rated recipes error:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
};