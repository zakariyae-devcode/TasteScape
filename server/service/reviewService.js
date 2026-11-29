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




export const deleteReviewService = async (
  recipeId,
  reviewId,
  currentUserId,
  currentUserRole = "user"
) => {
  if (!recipeId || !mongoose.Types.ObjectId.isValid(recipeId)) {
    const error = new Error("INVALID_RECIPE_ID");
    error.statusCode = 400;
    throw error;
  }

  if (!reviewId || !mongoose.Types.ObjectId.isValid(reviewId)) {
    const error = new Error("INVALID_REVIEW_ID");
    error.statusCode = 400;
    throw error;
  }

  const recipe = await Recipe.findById(recipeId);
  if (!recipe) {
    const error = new Error("RECIPE_NOT_FOUND");
    error.statusCode = 404;
    throw error;
  }

  // البحث عن التقييم الفرعي داخل مصفوفة reviews
  const review = recipe.reviews.id(reviewId);
  if (!review) {
    const error = new Error("REVIEW_NOT_FOUND");
    error.statusCode = 404;
    throw error;
  }

  // التحقق من أن المستخدم هو صاحب التقييم أو أدمن
  const reviewOwnerId = review.user?._id
    ? review.user._id.toString()
    : review.user?.toString();

  const isOwner = currentUserId && reviewOwnerId === currentUserId.toString();
  const isAdmin = currentUserRole === "admin";

  if (!isOwner && !isAdmin) {
    const error = new Error("FORBIDDEN_REVIEW_DELETE");
    error.statusCode = 403;
    throw error;
  }

  // حذف التقييم الفرعي من المصفوفة
  review.deleteOne();

  // إعادة حساب متوسط التقييم بعد الحذف
  const totalReviews = recipe.reviews.length;
  if (totalReviews === 0) {
    recipe.averageRating = 0;
  } else {
    const sumRatings = recipe.reviews.reduce(
      (acc, item) => acc + Number(item.rating),
      0
    );
    recipe.averageRating = Number((sumRatings / totalReviews).toFixed(1));
  }

  await recipe.save();
  return recipe;
};


export const getAllReviewService = async ({
  page = 1,
  limit = 10,
  recipeId,
  userId,
} = {}) => {
  const recipeFilter = {};

  if (recipeId !== undefined && recipeId !== null && String(recipeId).trim() !== "") {
    if (!mongoose.Types.ObjectId.isValid(recipeId)) {
      const error = new Error("INVALID_RECIPE_ID");
      error.statusCode = 400;
      throw error;
    }
    recipeFilter._id = recipeId;
  }

  if (userId !== undefined && userId !== null && String(userId).trim() !== "") {
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      const error = new Error("INVALID_USER_ID");
      error.statusCode = 400;
      throw error;
    }
    recipeFilter["reviews.user"] = userId;
  }

  const pageNumber = Math.max(1, Number.parseInt(page, 10) || 1);
  const limitNumber = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 10));
  const skip = (pageNumber - 1) * limitNumber;

  const recipes = await Recipe.find(recipeFilter)
    .select("title reviews")
    .populate("reviews.user", "username email")
    .lean();

  let allReviews = [];

  for (const recipe of recipes) {
    const reviewsList = Array.isArray(recipe.reviews) ? recipe.reviews : [];

    for (const rev of reviewsList) {
      const revUserId = rev.user?._id ? rev.user._id.toString() : rev.user?.toString();

      if (userId && revUserId !== userId.toString()) {
        continue;
      }

      allReviews.push({
        _id: rev._id,
        rating: rev.rating,
        comment: rev.comment,
        createdAt: rev.createdAt,
        updatedAt: rev.updatedAt,
        user: rev.user,
        recipe: {
          _id: recipe._id,
          title: recipe.title,
        },
      });
    }
  }

  // ترتيب التقييمات من الأحدث إلى الأقدم
  allReviews.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  const total = allReviews.length;
  const paginatedReviews = allReviews.slice(skip, skip + limitNumber);

  return {
    reviews: paginatedReviews,
    pagination: {
      total,
      page: pageNumber,
      limit: limitNumber,
      totalPages: Math.ceil(total / limitNumber),
    },
  };
};