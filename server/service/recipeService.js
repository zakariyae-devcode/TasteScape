import Recipe  from "../models/Recipe.js";

import fs from "fs/promises";
import path from "path";
import mongoose from "mongoose";
const ALLOWED_STATUSES=["مسودة","منشورة"];

export const createNewRecipeService = async (recipeData ,file,userId)=>{
    const imageUrl= file  ? `/uploads/${file.filename}` : undefined;

    const newRecipe = new Recipe({
    ...recipeData,
    imageUrl,
    author: userId,
  });

  await newRecipe.save();
  return newRecipe;

}

export const updateRecipeService = async (recipeId, updateData, file, userId, userRole) => {
    // 1. البحث عن الوصفة
    const recipe = await Recipe.findById(recipeId);
    if (!recipe) {
        if (file) await fs.unlink(file.path).catch(() => {});
        throw new Error("RECIPE_NOT_FOUND");
    }

    // 2. التحقق من الصلاحيات (المالك أو الأدمن)
    const isAuthor = recipe.author.toString() === userId;
    const isAdmin = userRole === "admin";

    if (!isAuthor && !isAdmin) {
        if (file) await fs.unlink(file.path).catch(() => {});
        throw new Error("UNAUTHORIZED");
    }

    let imageUrl = recipe.imageUrl; 

    // 3. التعامل مع رفع الصورة الجديدة وحذف القديمة
    if (file) {
        if (recipe.imageUrl) {
            const oldImagePath = path.join(process.cwd(), recipe.imageUrl);
            try {
                await fs.unlink(oldImagePath);
            } catch (err) {
                console.error("Failed to delete old image file:", err);
            }
        }
        imageUrl = `/uploads/${file.filename}`;
    }

    // 4. تنفيذ التحديث في قاعدة البيانات
    const updatedRecipe = await Recipe.findByIdAndUpdate(
        recipeId,
        { $set: updateData, imageUrl },
        { new: true, runValidators: true }
    );

    return updatedRecipe;
};

export const deleteRecipeService = async (recipeId, userId, userRole) => {
    const recipe = await Recipe.findById(recipeId);
    if (!recipe) {
        throw new Error("RECIPE_NOT_FOUND");
    }

    const isAuthor = recipe.author.toString() === userId;
    const isAdmin = userRole === "admin";

    if (!isAuthor && !isAdmin) {
        throw new Error("UNAUTHORIZED");
    }

    // حذف صورة الوصفة من السيرفر إذا كانت موجودة
    if (recipe.imageUrl) {
        const imagePath = path.join(process.cwd(), recipe.imageUrl);
        try {
            await fs.unlink(imagePath);
        } catch (err) {
            console.error("Failed to delete recipe image file:", err);
        }
    }

    
    await Recipe.findByIdAndDelete(recipeId);
    return true;
    

    
};

export const getAllRecipesService = async (queryParams) => {
    const { search, category, page = 1, limit = 10 } = queryParams;
    let query = {
        status: "منشورة"
    };

    if (search) {
        query.$or = [
            { title: { $regex: search, $options: "i" } },
            { description: { $regex: search, $options: "i" } }
        ];
    }
    if (category && category !== "الكل" && category !== "all") {
        query.category = category;
    }

    const pageNumber = parseInt(page, 10);
    const limitNumber = parseInt(limit, 10);
    const skip = (pageNumber - 1) * limitNumber;

    const totalRecipes = await Recipe.countDocuments(query);

    // تم تصحيح {query} إلى query مباشرة
    const recipes = await Recipe.find(query)
        .populate("author", "username email")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNumber);

    return {
        recipes,
        currentPage: pageNumber,
        totalPages: Math.ceil(totalRecipes / limitNumber),
        totalRecipes,
    };
};

export const getRecipeByIdService = async (recipeId) => {
    const recipe = await Recipe.findById(recipeId).populate("author", "username email");
    
    if (!recipe) {
        throw new Error("RECIPE_NOT_FOUND");
    }
    
    return recipe;
};

export const updateRecipeStatusService = async ({ recipeId, status, userId, userRole }) => {
    
  if (!mongoose.Types.ObjectId.isValid(recipeId)) {
    const error = new Error("INVALID_RECIPE_ID");
    error.statusCode = 400;
    throw error;
  }

  if (!ALLOWED_STATUSES.includes(status)) {
    const error = new Error("INVALID_STATUS");
    error.statusCode = 400;
    throw error;
  }

  const recipe = await Recipe.findById(recipeId);
  if (!recipe) {
    const error = new Error("RECIPE_NOT_FOUND");
    error.statusCode = 404;
    throw error;
  }

  const isOwner = recipe.author.toString() === String(userId);
  const isAdmin = String(userRole).toLowerCase() === "admin";

  if (!isOwner && !isAdmin) {
    const error = new Error("FORBIDDEN_RECIPE_ACCESS");
    error.statusCode = 403;
    throw error;
  }

  recipe.status = status;
  await recipe.save();

  return recipe;
};

export const getMyRecipesService = async ({ userId, queryParams = {} }) => {
  if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
    const error = new Error("INVALID_USER_ID");
    error.statusCode = 400;
    throw error;
  }

  const { status, search, page = 1, limit = 10 } = queryParams;

  const query = {
    author: new mongoose.Types.ObjectId(userId),
  };

  if (status && status !== "all" && status !== "الكل") {
    if (!ALLOWED_STATUSES.includes(status)) {
      const error = new Error("INVALID_STATUS");
      error.statusCode = 400;
      throw error;
    }
    query.status = status;
  }

  if (search && String(search).trim()) {
    const trimmedSearch = String(search).trim();
    query.$or = [
      { title: { $regex: trimmedSearch, $options: "i" } },
      { description: { $regex: trimmedSearch, $options: "i" } },
    ];
  }

  const pageNumber = Math.max(1, Number.parseInt(page, 10) || 1);
  const limitNumber = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 10));
  const skip = (pageNumber - 1) * limitNumber;

  const totalRecipes = await Recipe.countDocuments(query);

  const recipes = await Recipe.find(query)
    .populate("author", "username email")
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limitNumber);

  return {
    recipes,
    currentPage: pageNumber,
    totalPages: Math.ceil(totalRecipes / limitNumber),
    totalRecipes,
  };
};


export const getTopRatedRecipesService = async (queryParams = {}) => {
  const { limit = 5, category, minRating = 0 } = queryParams;

  const query = {
    status: "منشورة",
  };

  const parsedMinRating = Number.parseFloat(minRating);
  if (!Number.isNaN(parsedMinRating) && parsedMinRating > 0) {
    query.averageRating = { $gte: parsedMinRating };
  }

  if (category && category !== "all" && category !== "الكل") {
    query.category = category;
  }

  const limitNumber = Math.min(50, Math.max(1, Number.parseInt(limit, 10) || 5));

  const recipes = await Recipe.find(query)
    .populate("author", "username")
    .sort({ averageRating: -1, createdAt: -1 })
    .limit(limitNumber);

  return {
    recipes,
    count: recipes.length,
  };
};