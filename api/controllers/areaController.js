import mongoose from "mongoose";

import Area from "../models/Area.js";
import CollectionRequest from "../models/CollectionRequest.js";

function isValidId(id) {
  return typeof id === "string" && mongoose.isValidObjectId(id);
}

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function handleAreaError(error, res, next) {
  if (error?.name === "CastError") {
    return res.status(400).json({
      success: false,
      message: `Invalid ${error.path || "id"}: ${error.value}`,
    });
  }
  if (error?.code === 11000) {
    return res.status(409).json({
      success: false,
      message: "An area with this name already exists",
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

export async function getAreas(req, res, next) {
  try {
    const filter = {};
    if (req.query.activeOnly === "true") filter.isActive = true;

    const areas = await Area.find(filter).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: areas.length,
      data: areas,
    });
  } catch (error) {
    return handleAreaError(error, res, next);
  }
}

export async function getAreaById(req, res, next) {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid area id",
      });
    }

    const area = await Area.findById(id);
    if (!area) {
      return res.status(404).json({
        success: false,
        message: "Area not found",
      });
    }

    return res.status(200).json({
      success: true,
      data: area,
    });
  } catch (error) {
    return handleAreaError(error, res, next);
  }
}

export async function createArea(req, res, next) {
  try {
    const { name, city, description, isActive } = req.body ?? {};

    if (!isNonEmptyString(name) || !isNonEmptyString(city)) {
      return res.status(400).json({
        success: false,
        message: "name and city are required",
      });
    }

    if (description !== undefined && typeof description !== "string") {
      return res.status(400).json({
        success: false,
        message: "description must be a string",
      });
    }

    if (isActive !== undefined && typeof isActive !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "isActive must be a boolean",
      });
    }

    const area = await Area.create({
      name: name.trim(),
      city: city.trim(),
      description: description?.trim() || "",
      ...(isActive !== undefined ? { isActive } : {}),
    });

    return res.status(201).json({
      success: true,
      data: area,
    });
  } catch (error) {
    return handleAreaError(error, res, next);
  }
}

export async function updateArea(req, res, next) {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid area id",
      });
    }

    const existingArea = await Area.findById(id);
    if (!existingArea) {
      return res.status(404).json({
        success: false,
        message: "Area not found",
      });
    }

    const { name, city, description, isActive } = req.body ?? {};
    const updates = {};

    if (name !== undefined) {
      if (!isNonEmptyString(name)) {
        return res.status(400).json({
          success: false,
          message: "Area name cannot be empty",
        });
      }
      updates.name = name.trim();
    }

    if (city !== undefined) {
      if (!isNonEmptyString(city)) {
        return res.status(400).json({
          success: false,
          message: "City cannot be empty",
        });
      }
      updates.city = city.trim();
    }

    if (description !== undefined) {
      if (typeof description !== "string") {
        return res.status(400).json({
          success: false,
          message: "description must be a string",
        });
      }
      updates.description = description.trim();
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

    const area = await Area.findByIdAndUpdate(id, updates, {
      new: true,
      runValidators: true,
    });

    return res.status(200).json({
      success: true,
      data: area,
    });
  } catch (error) {
    return handleAreaError(error, res, next);
  }
}

export async function deleteArea(req, res, next) {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid area id",
      });
    }

    const area = await Area.findById(id);
    if (!area) {
      return res.status(404).json({
        success: false,
        message: "Area not found",
      });
    }

    const isReferenced = await CollectionRequest.exists({ area: id });
    if (isReferenced) {
      area.isActive = false;
      await area.save();

      return res.status(200).json({
        success: true,
        action: "deactivated",
        message:
          "Area is used by existing collection requests and has been deactivated instead of deleted.",
        data: area,
      });
    }

    await area.deleteOne();

    return res.status(200).json({
      success: true,
      action: "deleted",
      message: "Area deleted successfully.",
      data: area,
    });
  } catch (error) {
    return handleAreaError(error, res, next);
  }
}
