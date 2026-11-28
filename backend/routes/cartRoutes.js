import express from "express";

import {
  addToCart,
  getMyCart,
  updateCartQuantity,
  removeFromCart,
  clearCart,
} from "../controllers/cartController.js";

import authMiddleware from "../middleware/authMiddleware.js";

const router = express.Router();


// Add product to cart
router.post("/", authMiddleware, addToCart);


// Get logged-in user's cart
router.get("/", authMiddleware, getMyCart);


// Update product quantity
router.put("/:productId", authMiddleware, updateCartQuantity);


// Remove product from cart
router.delete("/:productId", authMiddleware, removeFromCart);


// Clear entire cart
router.delete("/", authMiddleware, clearCart);


export default router;