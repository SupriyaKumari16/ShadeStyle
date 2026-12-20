
import express from "express";

import authMiddleware from "../middleware/authMiddleware.js";

import {
  getOrderChatSession,
  sendOrderChatMessage,
} from "../controllers/orderChatController.js";

const router = express.Router();

// Open existing chat or create a new product-specific chat
router.get(
  "/:orderId/product/:itemId",
  authMiddleware,
  getOrderChatSession
);

// Send message to Order Help Bot
router.post(
  "/:orderId/product/:itemId/message",
  authMiddleware,
  sendOrderChatMessage
);

export default router;
