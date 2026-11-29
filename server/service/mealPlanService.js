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


export const generateSmartGroceryListService = async (userId, weekStartDate) => {
  if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
    const error = new Error("INVALID_USER_ID");
    error.statusCode = 400;
    throw error;
  }

  const normalizedDate = normalizeWeekStartDate(weekStartDate);

  // 1. جلب جدول الوجبات للأسبوع مع جلب المكونات وعناوين الوصفات فقط
  const mealPlan = await MealPlan.findOne({
    user: userId,
    weekStartDate: normalizedDate,
  }).populate({
    path: "days.meals.recipe",
    select: "title ingredients",
  });

  if (!mealPlan) {
    const error = new Error("MEAL_PLAN_NOT_FOUND");
    error.statusCode = 404;
    throw error;
  }

  // 2. استخدام Map لجمع ودمج المكونات المتشابهة لمنع التكرار
  const groceryMap = new Map();

  mealPlan.days.forEach((day) => {
    (day.meals || []).forEach((mealItem) => {
      const recipe = mealItem.recipe;
      if (recipe && Array.isArray(recipe.ingredients)) {
        const mealServings = Number(mealItem.servings) > 0 ? Number(mealItem.servings) : 1;

        recipe.ingredients.forEach((ingredientText) => {
          if (!ingredientText || typeof ingredientText !== "string") return;

          const trimmedOriginal = ingredientText.trim();
          if (!trimmedOriginal) return;

          const cleanKey = trimmedOriginal.toLowerCase();

          if (groceryMap.has(cleanKey)) {
            const existing = groceryMap.get(cleanKey);
            existing.count += mealServings;
            if (!existing.recipes.includes(recipe.title) && recipe.title) {
              existing.recipes.push(recipe.title);
            }
          } else {
            groceryMap.set(cleanKey, {
              item: trimmedOriginal,
              count: mealServings,
              checked: false,
              recipes: recipe.title ? [recipe.title] : [],
            });
          }
        });
      }
    });
  });

  // 3. تحويل الـ Map إلى مصفوفة نظيفة جاهزة للواجهة الأمامية
  return Array.from(groceryMap.values());
};