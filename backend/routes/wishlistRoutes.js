
import express from "express";

import {
  getMyWishlist,
  addToWishlist,
  removeFromWishlist,
} from "../controllers/wishlistController.js";

import authMiddleware from "../middleware/authMiddleware.js";

const router = express.Router();

// Get logged-in user's wishlist
router.get("/", authMiddleware, getMyWishlist);

// Add product to wishlist
router.post("/", authMiddleware, addToWishlist);

// Remove product from wishlist
router.delete("/:productId", authMiddleware, removeFromWishlist);

export default router;
