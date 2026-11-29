import { addReviewService,deleteReviewService,getAllReviewService, } from "../service/reviewService.js";
import { reviewValidation } from "../validation/reiewValidation.js"; // استيراد المخطط


export const getAllReviews = async (req, res) => {
  try {
    const { page, limit, recipeId, userId } = req.query;

    const data = await getAllReviewService({
      page,
      limit,
      recipeId,
      userId,
    });

    return res.status(200).json({
      success: true,
      ...data,
    });
  } catch (err) {
    if (err.message === "INVALID_RECIPE_ID") {
      return res.status(400).json({
        success: false,
        error: "معرّف الوصفة غير صالح",
      });
    }

    if (err.message === "INVALID_USER_ID") {
      return res.status(400).json({
        success: false,
        error: "معرّف المستخدم غير صالح",
      });
    }

    if (err.statusCode) {
      return res.status(err.statusCode).json({
        success: false,
        error: err.message,
      });
    }

    console.error("Get all reviews error:", err);
    return res.status(500).json({
      success: false,
      error: "Internal server error",
    });
  }
};

export const addReview = async (req, res) => {
  try {
    const recipeId = req.params.id;
    const userId = req.user?.userId || req.user?.id || req.userId;

    if (!userId) {
      return res.status(401).json({ error: "Unauthorized; please log in first." });
    }

    // 1. التحقق من صحة المدخلات باستخدام Zod
    const validationResult = reviewValidation.safeParse(req.body);
    if (!validationResult.success) {
      const errorMessages = validationResult.error.errors.map((err) => err.message);
      return res.status(400).json({ errors: errorMessages });
    }

    // 2. استدعاء خدمة إضافة التقييم مباشرة
    const updatedRecipe = await addReviewService(
      recipeId,
      userId,
      validationResult.data
    );

    return res.status(201).json({
      success: true,
      message: "Review added successfully ⭐",
      recipe: updatedRecipe,
    });
  } catch (error) {
    // 3. معالجة الأخطاء القادمة من الـ Service
    if (error.message === "INVALID_RECIPE_ID") {
      return res.status(400).json({ error: "Invalid recipe ID" });
    }
    if (error.message === "RECIPE_NOT_FOUND") {
      return res.status(404).json({ error: "Recipe not found" });
    }
    if (error.message === "ALREADY_REVIEWED") {
      return res.status(400).json({ error: "You have already reviewed this recipe." });
    }

    console.error("Add review error:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
};

export const deleteReview = async (req, res) => {
  try {
    const recipeId = req.params.recipeId || req.params.id;
    const reviewId = req.params.reviewId;
    const currentUserId = req.user?.userId || req.user?.id || req.userId;
    const currentUserRole = req.user?.role || "user";

    if (!currentUserId) {
      return res.status(401).json({
        success: false,
        error: "غير مصرح؛ يرجى تسجيل الدخول أولاً",
      });
    }

    const updatedRecipe = await deleteReviewService(
      recipeId,
      reviewId,
      currentUserId,
      currentUserRole
    );

    return res.status(200).json({
      success: true,
      message: "تم حذف التقييم وتحديث متوسط التقييم بنجاح",
      averageRating: updatedRecipe.averageRating,
      recipe: updatedRecipe,
    });
  } catch (err) {
    if (err.message === "INVALID_RECIPE_ID") {
      return res.status(400).json({
        success: false,
        error: "معرّف الوصفة غير صالح",
      });
    }

    if (err.message === "INVALID_REVIEW_ID") {
      return res.status(400).json({
        success: false,
        error: "معرّف التقييم غير صالح",
      });
    }

    if (err.message === "RECIPE_NOT_FOUND") {
      return res.status(404).json({
        success: false,
        error: "الوصفة غير موجودة",
      });
    }

    if (err.message === "REVIEW_NOT_FOUND") {
      return res.status(404).json({
        success: false,
        error: "التقييم غير موجود",
      });
    }

    if (err.message === "FORBIDDEN_REVIEW_DELETE") {
      return res.status(403).json({
        success: false,
        error: "ليس لديك صلاحية حذف هذا التقييم",
      });
    }

    if (err.statusCode) {
      return res.status(err.statusCode).json({
        success: false,
        error: err.message,
      });
    }

    console.error("Delete review error:", err);
    return res.status(500).json({
      success: false,
      error: "Internal server error",
    });
  }
};