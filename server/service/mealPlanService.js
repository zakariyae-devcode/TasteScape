import mongoose from "mongoose";
import MealPlan from "../models/MealPlan.js";

const normalizeWeekStartDate = (dateInput) => {
  const parsed = new Date(dateInput);
  if (Number.isNaN(parsed.getTime())) {
    const error = new Error("INVALID_WEEK_START_DATE");
    error.statusCode = 400;
    throw error;
  }
  return new Date(
    Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate())
  );
};

const validateUniqueMealTypesPerDay = (daysData) => {
  for (const dayEntry of daysData) {
    const meals = Array.isArray(dayEntry?.meals) ? dayEntry.meals : [];
    const seenMealTypes = new Set();

    for (const meal of meals) {
      if (meal?.mealType) {
        if (seenMealTypes.has(meal.mealType)) {
          const error = new Error(
            `DUPLICATE_MEAL_TYPE_IN_DAY: ${dayEntry.day || "unknown"} - ${meal.mealType}`
          );
          error.statusCode = 400;
          throw error;
        }
        seenMealTypes.add(meal.mealType);
      }
    }
  }
};

export const upsertMealPlanService = async (userId, weekStartDate, daysData) => {
  if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
    const error = new Error("INVALID_USER_ID");
    error.statusCode = 400;
    throw error;
  }

  if (!Array.isArray(daysData)) {
    const error = new Error("INVALID_DAYS_DATA");
    error.statusCode = 400;
    throw error;
  }

  validateUniqueMealTypesPerDay(daysData);

  const normalizedDate = normalizeWeekStartDate(weekStartDate);

  const mealPlan = await MealPlan.findOneAndUpdate(
    { user: userId, weekStartDate: normalizedDate },
    {
      $set: {
        days: daysData,
      },
      $setOnInsert: {
        user: userId,
        weekStartDate: normalizedDate,
      },
    },
    {
      new: true,
      upsert: true,
      runValidators: true,
      setDefaultsOnInsert: true,
    }
  ).populate("days.meals.recipe", "title category prepTime cookTime servings");

  return mealPlan;
};
// 2. خوارزمية قائمة التسوق الذكية (Smart Grocery List)
export const generateSmartGroceryListService = async (userId, weekStartDate) => {
    // 1. جلب جدول الوجبات للأسبوع مع جلب المكونات وعناوين الوصفات فقط
    const mealPlan = await MealPlan.findOne({ user: userId, weekStartDate })
        .populate({
            path: "days.meals.recipe",
            select: "title ingredients"
        });

    if (!mealPlan) {
        throw new Error("MEAL_PLAN_NOT_FOUND");
    }

    // 2. استخدام Map لجمع ودمج المكونات المتشابهة لمنع التكرار
    const groceryMap = new Map();

    mealPlan.days.forEach(day => {
        day.meals.forEach(mealItem => {
            const recipe = mealItem.recipe;
            if (recipe && recipe.ingredients && Array.isArray(recipe.ingredients)) {
                recipe.ingredients.forEach(ingredientText => {
                    if (!ingredientText) return;

                    // تنظيف النص لتوحيد المطابقة (حروف صغيرة وبدون مسافات زائدة)
                    const cleanKey = ingredientText.toLowerCase().trim();

                    if (groceryMap.has(cleanKey)) {
                        // إذا كان المكون موجوداً من قبل، نزيد عدد مرات تكراره أو ندمجه
                        const existing = groceryMap.get(cleanKey);
                        existing.count += (mealItem.servings || 1);
                    } else {
                        // إذا كان يظهر لأول مرة
                        groceryMap.set(cleanKey, {
                            item: ingredientText, // النص الأصلي كما كتبه المستخدم
                            count: mealItem.servings || 1,
                            checked: false
                        });
                    }
                });
            }
        });
    });

    // 3. تحويل الـ Map إلى مصفوفة نظيفة جاهزة للواجهة الأمامية
    return Array.from(groceryMap.values());
};