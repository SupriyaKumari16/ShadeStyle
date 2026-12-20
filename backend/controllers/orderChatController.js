
import { pool } from "../config/db.js";

// PARSE ORDER ID
const parseOrderId = (value) => {
  if (typeof value !== "string" || !/^SS\d+$/.test(value)) {
    return null;
  }

  const id = Number(value.slice(2));

  return Number.isSafeInteger(id) && id > 0 ? id : null;
};

// VERIFY ORDER AND PRODUCT OWNERSHIP
const verifyOrderItem = async (userId, orderId, itemId) => {
  const result = await pool.query(
    `SELECT
       o.id AS order_id,
       o.status AS order_status,
       o.payment_method,
       o.payment_status,
       oi.id AS order_item_id,
       oi.product_id,
       oi.product_name,
       oi.product_image,
       oi.price,
       oi.quantity,
       oi.selected_size
     FROM orders o
     INNER JOIN order_items oi ON oi.order_id = o.id
     WHERE o.id = $1
       AND o.user_id = $2
       AND oi.id = $3`,
    [orderId, userId, itemId]
  );

  return result.rows[0] || null;
};

// GET OR CREATE ACTIVE CHAT SESSION
const getOrCreateActiveSession = async (userId, orderId, itemId) => {
  const existingResult = await pool.query(
    `SELECT *
     FROM order_chat_sessions
     WHERE user_id = $1
       AND order_id = $2
       AND order_item_id = $3
       AND status = 'ACTIVE'
     ORDER BY created_at DESC, id DESC
     LIMIT 1`,
    [userId, orderId, itemId]
  );

  const existingSession = existingResult.rows[0];

  if (existingSession) {
    // Check 30-minute inactivity
    const expiryResult = await pool.query(
      `UPDATE order_chat_sessions
       SET status = 'CLOSED'
       WHERE id = $1
         AND status = 'ACTIVE'
         AND updated_at <= CURRENT_TIMESTAMP - INTERVAL '30 minutes'
       RETURNING id`,
      [existingSession.id]
    );

    // Session was not expired: reuse it
    if (expiryResult.rowCount === 0) {
      return existingSession;
    }
  }

  // Create a fresh session
  const newSessionResult = await pool.query(
    `INSERT INTO order_chat_sessions
       (user_id, order_id, order_item_id, status)
     VALUES ($1, $2, $3, 'ACTIVE')
     RETURNING *`,
    [userId, orderId, itemId]
  );

  return newSessionResult.rows[0];
};

// GET OR CREATE PRODUCT-SPECIFIC CHAT SESSION
export const getOrderChatSession = async (req, res) => {
  try {
    const userId = req.user.id;
    const orderId = parseOrderId(req.params.orderId);
    const itemId = Number(req.params.itemId);

    if (
      !orderId ||
      !Number.isSafeInteger(itemId) ||
      itemId <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid order or product ID.",
      });
    }

    const item = await verifyOrderItem(userId, orderId, itemId);

    if (!item) {
      return res.status(404).json({
        success: false,
        message: "Order product not found.",
      });
    }

    const session = await getOrCreateActiveSession(
      userId,
      orderId,
      itemId
    );

    // Only fetch messages belonging to the current session
    const messagesResult = await pool.query(
      `SELECT id, sender, message, created_at
       FROM order_chat_messages
       WHERE session_id = $1
       ORDER BY created_at ASC, id ASC`,
      [session.id]
    );

    return res.status(200).json({
      success: true,
      session,
      product: item,
      messages: messagesResult.rows,
    });
  } catch (error) {
    console.error("Get order chat session error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to open order chat.",
    });
  }
};

// SEND MESSAGE TO ORDER HELP BOT
export const sendOrderChatMessage = async (req, res) => {
  try {
    const userId = req.user.id;
    const orderId = parseOrderId(req.params.orderId);
    const itemId = Number(req.params.itemId);
    const { message } = req.body;

    if (
      !orderId ||
      !Number.isSafeInteger(itemId) ||
      itemId <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid order or product ID.",
      });
    }

    if (
      typeof message !== "string" ||
      !message.trim() ||
      message.trim().length > 2000
    ) {
      return res.status(400).json({
        success: false,
        message: "Enter a message of up to 2000 characters.",
      });
    }

    const item = await verifyOrderItem(userId, orderId, itemId);

    if (!item) {
      return res.status(404).json({
        success: false,
        message: "Order product not found.",
      });
    }

    const session = await getOrCreateActiveSession(
      userId,
      orderId,
      itemId
    );

    if (session.status === "CLOSED") {
      return res.status(400).json({
        success: false,
        message: "This support conversation is closed.",
      });
    }

    // SAVE CUSTOMER MESSAGE
    await pool.query(
      `INSERT INTO order_chat_messages
         (session_id, sender, message)
       VALUES ($1, 'user', $2)`,
      [session.id, message.trim()]
    );

    // UPDATE LAST ACTIVITY TIME
    await pool.query(
      `UPDATE order_chat_sessions
       SET updated_at = CURRENT_TIMESTAMP
       WHERE id = $1`,
      [session.id]
    );

    // GET CURRENT SESSION HISTORY
    const historyResult = await pool.query(
      `SELECT sender, message
       FROM order_chat_messages
       WHERE session_id = $1
       ORDER BY created_at DESC, id DESC
       LIMIT 12`,
      [session.id]
    );

    const history = historyResult.rows.reverse();

    let reply;

    try {
      if (!process.env.GEMINI_API_KEY) {
        throw new Error("GEMINI_API_KEY is missing.");
      }

      const { GoogleGenAI } = await import("@google/genai");

      const ai = new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY,
        apiVersion: "v1beta",
      });

      const prompt = `
You are ShadeStyles Order Help Assistant.

You help customers with their orders in Hindi, Hinglish and English.
Reply in the same language used by the customer.

VERIFIED ORDER INFORMATION:

Order ID: SS${item.order_id}
Order status: ${item.order_status}
Payment method: ${item.payment_method}
Payment status: ${item.payment_status}

SELECTED PRODUCT:

Product name: ${item.product_name}
Product ID: ${item.product_id}
Quantity: ${item.quantity}
Size: ${item.selected_size || "Not specified"}
Price: INR ${item.price}

RULES:

- Answer using only the verified information above.
- Never invent tracking details or delivery dates.
- Never claim an order has been cancelled, returned or refunded unless verified status confirms it.
- Do not claim to have completed an action.
- For cancellation, return, exchange or refund requests, explain that you can guide the customer and that the request must be submitted through the supported process.
- Never expose internal database details or API information.
- Be warm, professional and concise.
- If you do not know something, say so honestly.
`;

      const contents = history.map((entry) => ({
        role: entry.sender === "user" ? "user" : "model",
        parts: [{ text: entry.message }],
      }));

      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: [
          {
            role: "user",
            parts: [{ text: prompt }],
          },
          ...contents,
        ],
      });

      reply =
        response.text ||
        "I'm sorry, I couldn't prepare a response. Please try again.";

    } catch (aiError) {
      console.error("Order help AI error:", aiError.message);

      reply =
        "Sorry, I'm having trouble responding right now. Please try again in a moment.";
    }

    // SAVE BOT RESPONSE
    const savedReply = await pool.query(
      `INSERT INTO order_chat_messages
         (session_id, sender, message)
       VALUES ($1, 'bot', $2)
       RETURNING id, sender, message, created_at`,
      [session.id, reply]
    );

    // UPDATE SESSION ACTIVITY
    await pool.query(
      `UPDATE order_chat_sessions
       SET updated_at = CURRENT_TIMESTAMP
       WHERE id = $1`,
      [session.id]
    );

    return res.status(200).json({
      success: true,
      sessionId: session.id,
      reply: savedReply.rows[0],
    });

  } catch (error) {
    console.error("Send order chat message error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to send your message.",
    });
  }
};

