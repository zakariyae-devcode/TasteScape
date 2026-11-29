import {
  upsertMealPlanService,
  generateSmartGroceryListService,
} from "../service/mealPlanService.js";

// 1. إنشاء أو تحديث مخطط الوجبات للأسبوع
export const upsertMealPlan = async (req, res, next) => {
  try {
    const userId = req.body.user || req.user?._id || req.user?.id;
    const { weekStartDate, days } = req.body;

    const mealPlan = await upsertMealPlanService(userId, weekStartDate, days);

    return res.status(200).json({
      success: true,
      message: "Meal plan saved successfully",
      data: mealPlan,
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        error: error.message,
      });
    }
    return next(error);
  }
};

// 2. توليد واسترجاع قائمة التسوق الذكية
export const getSmartGroceryList = async (req, res, next) => {
  try {
    const userId = req.user?._id || req.user?.id;
    const { weekStartDate } = req.query;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "غير مصرح بالوصول",
      });
    }

    if (!weekStartDate) {
      return res.status(400).json({
        success: false,
        message: "يجب تحديد تاريخ بداية الأسبوع (weekStartDate)",
      });
    }

    const groceryList = await generateSmartGroceryListService(
      userId,
      weekStartDate
    );

    return res.status(200).json({
      success: true,
      count: Array.isArray(groceryList) ? groceryList.length : 0,
      data: groceryList,
    });
  } catch (error) {
    if (error.message === "MEAL_PLAN_NOT_FOUND") {
      return res.status(404).json({
        success: false,
        message: "لا يوجد مخطط وجبات مسجل لهذا الأسبوع",
      });
    }

    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        error: error.message,
      });
    }

    return next(error);
  }
};