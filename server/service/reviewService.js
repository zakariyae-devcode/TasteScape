import Recipe from "../models/Recipe.js";

import mongoose from "mongoose";
import Review from "../models/Review.js";

export const addReviewService = async (recipeId, userId, { rating, comment }) => {
  if (!recipeId || !mongoose.Types.ObjectId.isValid(recipeId)) {
    const error = new Error("INVALID_RECIPE_ID");
    error.statusCode = 400;
    throw error;
  }

  const recipe = await Recipe.findById(recipeId);
  if (!recipe) {
    const error = new Error("RECIPE_NOT_FOUND");
    error.statusCode = 404;
    throw error;
  }

  const existingReview = recipe.reviews.find((rev) => {
    const revUserId = rev.user?._id ? rev.user._id.toString() : rev.user?.toString();
    return revUserId === userId.toString();
  });

  if (existingReview) {
    const error = new Error("ALREADY_REVIEWED");
    error.statusCode = 400;
    throw error;
  }

  recipe.reviews.push({
    user: userId,
    rating: Number(rating),
    comment: String(comment).trim(),
  });

  const totalReviews = recipe.reviews.length;
  const sumRatings = recipe.reviews.reduce((acc, item) => acc + Number(item.rating), 0);
  recipe.averageRating = Number((sumRatings / totalReviews).toFixed(1));

  await recipe.save();
  return recipe;
};


export const deleteReviewService = async (recipeId, reviewId, userId, userRole) => {
    const recipe = await Recipe.findById(recipeId);
    if (!recipe) throw new Error("RECIPE_NOT_FOUND");

    const review = recipe.reviews.id(reviewId);
    if (!review) throw new Error("REVIEW_NOT_FOUND");

    const isAuthor = review.user.toString() === userId.toString();
    const isAdmin = userRole === "admin";

    if (!isAuthor && !isAdmin) {
        throw new Error("UNAUTHORIZED");
    }

    // حذف التقييم باستخدام ميثود Mongoose المدمجة الفرعية
    recipe.reviews.pull(reviewId);

    // إعادة حساب متوسط التقييمات (إذا لم يتبق تقييمات يصبح 0)
    if (recipe.reviews.length > 0) {
        const totalReviews = recipe.reviews.length;
        const sumRatings = recipe.reviews.reduce((acc, item) => acc + item.rating, 0);
        recipe.averageRating = Number((sumRatings / totalReviews).toFixed(1));
    } else {
        recipe.averageRating = 0;
    }

    await recipe.save();
    return recipe;
};







export const getAllReviewService = async ({page = 1, limit = 10,recipeId,userId,} = {}) => {
  const filter = {};

  if (recipeId !== undefined && recipeId !== null && String(recipeId).trim() !== "") {
    if (!mongoose.Types.ObjectId.isValid(recipeId)) {
      const error = new Error("INVALID_RECIPE_ID");
      error.statusCode = 400;
      throw error;
    }
    filter.recipe = recipeId;
  }

  if (userId !== undefined && userId !== null && String(userId).trim() !== "") {
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      const error = new Error("INVALID_USER_ID");
      error.statusCode = 400;
      throw error;
    }
    filter.user = userId;
  }

  const pageNumber = Math.max(1, Number.parseInt(page, 10) || 1);
  const limitNumber = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 10));
  const skip = (pageNumber - 1) * limitNumber;

  const [reviews, total] = await Promise.all([
    Review.find(filter)
      .populate("user", "username email")
      .populate("recipe", "title")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNumber),
    Review.countDocuments(filter),
  ]);

  return {
    reviews,
    pagination: {
      total,
      page: pageNumber,
      limit: limitNumber,
      totalPages: Math.ceil(total / limitNumber),
    },
  };
};