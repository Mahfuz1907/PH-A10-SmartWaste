import mongoose from "mongoose";

import Category from "../models/Category.js";
import CollectionRequest from "../models/CollectionRequest.js";

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function isValidId(id) {
  return typeof id === "string" && mongoose.isValidObjectId(id);
}

async function findDuplicateCategory(name, excludeId = null) {
  const query = { name: new RegExp(`^${escapeRegExp(name.trim())}$`, "i") };
  if (excludeId) query._id = { $ne: excludeId };
  return Category.findOne(query);
}

function handleCategoryError(error, res, next) {
  if (error?.name === "CastError") {
    return res.status(400).json({
      success: false,
      message: `Invalid ${error.path || "id"}: ${error.value}`,
    });
  }
  if (error?.code === 11000) {
    return res.status(409).json({
      success: false,
      message: "A category with this name already exists",
    });
  }
  if (error?.name === "ValidationError") {
    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }
  return next(error);
}

export async function getCategories(req, res, next) {
  try {
    const filter = req.query.activeOnly === "true" ? { isActive: true } : {};
    const categories = await Category.find(filter).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: categories.length,
      data: categories,
    });
  } catch (error) {
    return handleCategoryError(error, res, next);
  }
}

export async function getCategoryById(req, res, next) {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid category id",
      });
    }

    const category = await Category.findById(id);
    if (!category) {
      return res.status(404).json({
        success: false,
        message: "Category not found",
      });
    }

    return res.status(200).json({
      success: true,
      data: category,
    });
  } catch (error) {
    return handleCategoryError(error, res, next);
  }
}

export async function createCategory(req, res, next) {
  try {
    const { name, description, pricePerKg, imageUrl, imagePublicId, isActive } =
      req.body;

    if (!name?.trim() || !description?.trim() || !imageUrl?.trim()) {
      return res.status(400).json({
        success: false,
        message: "name, description, and imageUrl are required",
      });
    }

    const numericPrice = Number(pricePerKg);
    if (!Number.isFinite(numericPrice) || numericPrice < 0) {
      return res.status(400).json({
        success: false,
        message: "pricePerKg must be a valid non-negative number",
      });
    }

    const existing = await findDuplicateCategory(name);

    if (existing) {
      return res.status(409).json({
        success: false,
        message: "A category with this name already exists",
      });
    }

    const category = await Category.create({
      name: name.trim(),
      description: description.trim(),
      pricePerKg: numericPrice,
      imageUrl: imageUrl.trim(),
      imagePublicId: imagePublicId?.trim() || "",
      isActive: typeof isActive === "boolean" ? isActive : true,
    });

    return res.status(201).json({
      success: true,
      data: category,
    });
  } catch (error) {
    return handleCategoryError(error, res, next);
  }
}

export async function updateCategory(req, res, next) {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid category id",
      });
    }

    const existingCategory = await Category.findById(id);
    if (!existingCategory) {
      return res.status(404).json({
        success: false,
        message: "Category not found",
      });
    }

    const { name, description, pricePerKg, imageUrl, imagePublicId, isActive } =
      req.body ?? {};
    const updates = {};

    if (name !== undefined) {
      if (typeof name !== "string" || !name.trim()) {
        return res.status(400).json({
          success: false,
          message: "Category name cannot be empty",
        });
      }
      const duplicate = await findDuplicateCategory(name, id);
      if (duplicate) {
        return res.status(409).json({
          success: false,
          message: "A category with this name already exists",
        });
      }
      updates.name = name.trim();
    }

    if (description !== undefined) {
      if (typeof description !== "string" || !description.trim()) {
        return res.status(400).json({
          success: false,
          message: "Description cannot be empty",
        });
      }
      updates.description = description.trim();
    }

    if (pricePerKg !== undefined) {
      const numericPrice = Number(pricePerKg);
      if (!Number.isFinite(numericPrice) || numericPrice < 0) {
        return res.status(400).json({
          success: false,
          message: "pricePerKg must be a valid non-negative number",
        });
      }
      updates.pricePerKg = numericPrice;
    }

    // Partial update: omitting imageUrl/imagePublicId preserves the existing
    // image on the category.
    if (imageUrl !== undefined) {
      if (typeof imageUrl !== "string" || !imageUrl.trim()) {
        return res.status(400).json({
          success: false,
          message: "imageUrl cannot be empty",
        });
      }
      updates.imageUrl = imageUrl.trim();
    }

    if (imagePublicId !== undefined) {
      if (typeof imagePublicId !== "string") {
        return res.status(400).json({
          success: false,
          message: "imagePublicId must be a string",
        });
      }
      updates.imagePublicId = imagePublicId.trim();
    }

    if (isActive !== undefined) {
      if (typeof isActive !== "boolean") {
        return res.status(400).json({
          success: false,
          message: "isActive must be a boolean",
        });
      }
      updates.isActive = isActive;
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid fields provided for update",
      });
    }

    const category = await Category.findByIdAndUpdate(id, updates, {
      new: true,
      runValidators: true,
    });

    return res.status(200).json({
      success: true,
      data: category,
    });
  } catch (error) {
    return handleCategoryError(error, res, next);
  }
}

export async function deleteCategory(req, res, next) {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid category id",
      });
    }

    const category = await Category.findById(id);
    if (!category) {
      return res.status(404).json({
        success: false,
        message: "Category not found",
      });
    }

    const isReferenced = await CollectionRequest.exists({ category: id });
    if (isReferenced) {
      category.isActive = false;
      await category.save();

      return res.status(200).json({
        success: true,
        action: "deactivated",
        message:
          "Category is used by existing collection requests and has been deactivated instead of deleted.",
        data: category,
      });
    }

    await category.deleteOne();

    return res.status(200).json({
      success: true,
      action: "deleted",
      message: "Category deleted successfully.",
      data: category,
    });
  } catch (error) {
    return handleCategoryError(error, res, next);
  }
}
