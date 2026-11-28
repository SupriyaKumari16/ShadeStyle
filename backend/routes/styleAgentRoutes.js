
import express from "express";

import { generateStyleAgentReply } from "../services/styleAgentService.js";

import {
  getOrCreateStyleAgentSession,
  saveStyleAgentTurn,
} from "../services/styleAgentMemoryService.js";

const router = express.Router();

const ALLOWED_COLLECTIONS = [
  "traditional",
  "trendy",
  "jewellery",
];

router.post("/chat", async (req, res) => {
  try {
    const { message, collection, sessionId } = req.body;

    // Validate message
    if (
      typeof message !== "string" ||
      !message.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Please enter a message.",
      });
    }

    // Validate collection
    if (
      collection !== undefined &&
      collection !== null &&
      (
        typeof collection !== "string" ||
        !ALLOWED_COLLECTIONS.includes(collection.toLowerCase())
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid collection.",
      });
    }

    // Retrieve or create customer session
    const session = await getOrCreateStyleAgentSession(
      sessionId || null,
      collection?.toLowerCase() || null
    );

    const activeCollection = session.collection || null;

    // Generate SHEDI response
    const result = await generateStyleAgentReply(
      message.trim(),
      activeCollection,
      session.history,
      session.context
    );

    const reply = result.reply;
    const products = result.products || [];

    // IMPORTANT:
    // Use newly detected collection if the session
    // did not previously have one.
    const collectionToSave =
      result.contextUpdates?.collection ||
      activeCollection ||
      null;

    // Save conversation and updated customer context
    const updatedSession = await saveStyleAgentTurn(
      session.session_id,
      message.trim(),
      reply,
      result.contextUpdates,
      collectionToSave
    );

    return res.status(200).json({
      success: true,
      sessionId: updatedSession.session_id,
      collection:
        updatedSession.collection || collectionToSave,
      reply,
      products,
    });

  } catch (error) {
    console.error("STYLE AGENT ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to generate a response. Please try again.",
    });
  }
});

export default router;



