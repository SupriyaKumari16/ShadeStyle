
import { randomUUID } from "crypto";
import { pool } from "../config/db.js";

const VALID_COLLECTIONS = [
  "traditional",
  "trendy",
  "jewellery",
];

const VALID_SKIN_TONES = [
  "Fair",
  "Light",
  "Medium",
  "Olive",
  "Tan",
  "Dusky",
  "Deep",
  "RichDeep",
];

const VALID_COLOR_MODES = [
  "all",
  "favourite",
  "skinTone",
  "general",
];

const isValidSessionId = (id) =>
  typeof id === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);

const normalizeCollection = (collection) => {
  if (typeof collection !== "string") return null;

  const normalized = collection.trim().toLowerCase();

  return VALID_COLLECTIONS.includes(normalized)
    ? normalized
    : null;
};

// Validate and clean customer preferences.
const sanitizeContext = (updates = {}) => {
  const clean = {};

  // Collection
  if (updates.collection !== undefined) {
    const collection = normalizeCollection(updates.collection);

    if (collection) {
      clean.collection = collection;
    }
  }

  // Skin tone preferences
  if (updates.skinTonePreference === "declined") {
    clean.skinTonePreference = "declined";
    clean.skinTone = null;
  } else {
    if (
      updates.skinTone !== undefined &&
      updates.skinTone !== null
    ) {
      const tone = VALID_SKIN_TONES.find(
        (item) =>
          item.toLowerCase() ===
          String(updates.skinTone).trim().toLowerCase()
      );

      if (tone) clean.skinTone = tone;
    }

    if (updates.skinTonePreference === "shared") {
      clean.skinTonePreference = "shared";
    }
  }

  // Favourite colours only when explicitly identified
  if (Array.isArray(updates.preferredColors)) {
    clean.preferredColors = [
      ...new Set(
        updates.preferredColors
          .filter(
            (color) =>
              typeof color === "string" &&
              color.trim().length > 0
          )
          .map((color) => color.trim())
      ),
    ].slice(0, 10);
  }

  // Colour selection mode
  if (
    typeof updates.colorPreferenceMode === "string" &&
    VALID_COLOR_MODES.includes(updates.colorPreferenceMode)
  ) {
    clean.colorPreferenceMode = updates.colorPreferenceMode;
  }

  // Existing wardrobe items
  if (Array.isArray(updates.wardrobeItems)) {
    clean.wardrobeItems = [
      ...new Set(
        updates.wardrobeItems
          .filter(
            (item) =>
              typeof item === "string" &&
              item.trim().length > 0
          )
          .map((item) => item.trim())
      ),
    ].slice(0, 30);
  }

  // Budget
  if (
    updates.budget !== undefined &&
    Number.isFinite(Number(updates.budget)) &&
    Number(updates.budget) > 0
  ) {
    clean.budget = Number(updates.budget);
  }

  // Size
  if (
    typeof updates.size === "string" &&
    updates.size.trim()
  ) {
    clean.size = updates.size.trim().slice(0, 30);
  }

  // Occasion
  if (
    typeof updates.occasion === "string" &&
    updates.occasion.trim()
  ) {
    clean.occasion = updates.occasion.trim().slice(0, 100);
  }

  // Style preferences
  if (
    typeof updates.stylePreferences === "string" &&
    updates.stylePreferences.trim()
  ) {
    clean.stylePreferences = updates.stylePreferences
      .trim()
      .slice(0, 300);
  }

  // Previously recommended product IDs
  if (Array.isArray(updates.recommendedProductIds)) {
    clean.recommendedProductIds = [
      ...new Set(
        updates.recommendedProductIds.filter(
          (id) => Number.isInteger(id) && id > 0
        )
      ),
    ].slice(-40);
  }

  return clean;
};

// Create a new session or retrieve an existing one.
export const getOrCreateStyleAgentSession = async (
  sessionId = null,
  collection = null
) => {
  const normalizedCollection =
    collection === null
      ? null
      : normalizeCollection(collection);

  if (collection !== null && !normalizedCollection) {
    throw new Error("Invalid collection.");
  }

  if (sessionId && !isValidSessionId(sessionId)) {
    throw new Error("Invalid session ID.");
  }

  const id = sessionId || randomUUID();

  await pool.query(
    `
    INSERT INTO style_agent_sessions (session_id, collection)
    VALUES ($1, $2::varchar)
    ON CONFLICT (session_id) DO NOTHING
    `,
    [id, normalizedCollection]
  );

  // Update collection only when a valid collection is supplied.
  if (normalizedCollection) {
    await pool.query(
      `
      UPDATE style_agent_sessions
      SET
        collection = $2::varchar,
        context = COALESCE(context, '{}'::jsonb)
                  || jsonb_build_object('collection', $2::varchar),
        updated_at = CURRENT_TIMESTAMP
      WHERE session_id = $1
      `,
      [id, normalizedCollection]
    );
  }

  const result = await pool.query(
    `
    SELECT *
    FROM style_agent_sessions
    WHERE session_id = $1
    `,
    [id]
  );

  if (result.rows.length === 0) {
    throw new Error(
      "Unable to create or retrieve Style Agent session."
    );
  }

  return result.rows[0];
};

// Save messages and validated customer preferences.
export const saveStyleAgentTurn = async (
  sessionId,
  userMessage,
  assistantMessage,
  contextUpdates = {},
  collection = null
) => {
  if (!isValidSessionId(sessionId)) {
    throw new Error("Invalid session ID.");
  }

  const normalizedCollection =
    collection === null
      ? null
      : normalizeCollection(collection);

  if (collection !== null && !normalizedCollection) {
    throw new Error("Invalid collection.");
  }

  const messages = [
    {
      role: "user",
      content: userMessage,
      timestamp: new Date().toISOString(),
    },
    {
      role: "assistant",
      content: assistantMessage,
      timestamp: new Date().toISOString(),
    },
  ];

  const safeContext = sanitizeContext(contextUpdates);

  const collectionToSave =
    normalizedCollection ||
    safeContext.collection ||
    null;

  if (collectionToSave) {
    safeContext.collection = collectionToSave;
  }

  const result = await pool.query(
    `
    UPDATE style_agent_sessions
    SET
      history = COALESCE(history, '[]'::jsonb) || $2::jsonb,
      context = COALESCE(context, '{}'::jsonb) || $3::jsonb,
      collection = COALESCE($4::varchar, collection),
      updated_at = CURRENT_TIMESTAMP
    WHERE session_id = $1
    RETURNING *
    `,
    [
      sessionId,
      JSON.stringify(messages),
      JSON.stringify(safeContext),
      collectionToSave,
    ]
  );

  if (result.rows.length === 0) {
    throw new Error("Style Agent session not found.");
  }

  return result.rows[0];
};

// Retrieve saved customer preferences.
export const getStyleAgentContext = async (sessionId) => {
  if (!isValidSessionId(sessionId)) {
    throw new Error("Invalid session ID.");
  }

  const result = await pool.query(
    `
    SELECT context
    FROM style_agent_sessions
    WHERE session_id = $1
    `,
    [sessionId]
  );

  if (result.rows.length === 0) {
    throw new Error("Style Agent session not found.");
  }

  return result.rows[0].context || {};
};

