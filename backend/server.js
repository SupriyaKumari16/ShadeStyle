
import express from "express";
import cors from "cors";
import dotenv from "dotenv";

import connectDB from "./config/db.js";

import productRoutes from "./routes/productRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import testRoutes from "./routes/testRoutes.js";
import addressRoutes from "./routes/addressRoutes.js";
import accountRoutes from "./routes/accountRoutes.js";
import orderRoutes from "./routes/orderRoutes.js";
import cartRoutes from "./routes/cartRoutes.js";
import wishlistRoutes from "./routes/wishlistRoutes.js";
import styleAgentRoutes from "./routes/styleAgentRoutes.js";
import paymentRoutes from "./routes/paymentRoutes.js";
import orderChatRoutes from "./routes/orderChatRoutes.js";

import {
  razorpayWebhook,
} from "./controllers/razorpayWebhookController.js";

dotenv.config();

const app = express();

/* =========================
   CORS
========================= */

const allowedOrigins = [
  "http://localhost:5173",
  "http://localhost:4173",
  "http://localhost:8080",
  "https://shade-style.vercel.app",
];

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  })
);



/* =========================
   RAZORPAY WEBHOOK
   MUST BE BEFORE express.json()
========================= */

app.post(
  "/api/payments/webhook",
  express.raw({
    type: "application/json",
  }),
  razorpayWebhook
);

/* =========================
   NORMAL JSON MIDDLEWARE
========================= */

app.use(express.json());

/* =========================
   TEST ROUTE
========================= */

app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "ShadeStyle Backend is running 🚀",
  });
});

/* =========================
   PRODUCT ROUTES
========================= */

app.use("/api/products", productRoutes);

/* =========================
   AUTH ROUTES
========================= */

app.use("/api/auth", authRoutes);

/* =========================
   TEST AUTH ROUTES
========================= */

app.use("/api/test", testRoutes);

/* =========================
   OTHER ROUTES
========================= */

app.use("/api/addresses", addressRoutes);
app.use("/api/account", accountRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/wishlist", wishlistRoutes);
app.use("/api/order-chat", orderChatRoutes);

/* =========================
   PAYMENT ROUTES
========================= */

app.use("/api/payments", paymentRoutes);

/* =========================
   AI STYLE AGENT
========================= */

app.use("/api/style-agent", styleAgentRoutes);

/* =========================
   START SERVER
========================= */

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    await connectDB();

app.listen(PORT, "0.0.0.0", () => {
  console.log(
    `Server running on port ${PORT}`
  );
});
  } catch (error) {
    console.error("Server startup failed:", error);
    process.exit(1);
  }
};

startServer();

