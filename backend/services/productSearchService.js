
import { pool } from "../config/db.js";

export const searchProducts = async ({
  category,
  color,
  collection,
  skinTone,
  allowedColors,
  size,
  maxPrice,
  excludeProductIds = [],
  showAllColors = false,
} = {}) => {
  try {
    const broadColorPreferences = [
      "pastel",
      "pastel colours",
      "pastel color",
      "pastel colors",
      "bright",
      "dark",
      "light",
      "neutral",
      "vibrant",
      "warm",
      "cool",
    ];

    const shouldSkipColorFilter =
      typeof color === "string" &&
      broadColorPreferences.includes(color.trim().toLowerCase());

    const exactColor = showAllColors || shouldSkipColorFilter
      ? undefined
      : color;

    let query = `
      SELECT
        id,
        name,
        price,
        rating,
        category,
        collection_type AS "collectionType",
        color,
        sizes,
        skin_tones AS "skinTones",
        image
      FROM products
      WHERE 1=1
    `;

    const values = [];
    let index = 1;

    if (category) {
      query += ` AND category ILIKE '%' || $${index} || '%'`;
      values.push(category);
      index++;
    }

    if (exactColor) {
      query += ` AND color ILIKE '%' || $${index} || '%'`;
      values.push(exactColor);
      index++;
    }

    if (collection) {
      query += ` AND LOWER(collection_type) = LOWER($${index})`;
      values.push(collection);
      index++;
    }

    // Skip skin-tone filtering when showing all colours.
    if (
      !showAllColors &&
      skinTone &&
      collection?.toLowerCase() !== "jewellery"
    ) {
      query += `
        AND EXISTS (
          SELECT 1
          FROM unnest(skin_tones) AS tone
          WHERE LOWER(TRIM(tone)) = LOWER($${index})
        )
      `;

      values.push(skinTone);
      index++;
    }

    // Skip approved-palette filtering when showing all colours.
    if (
      !showAllColors &&
      Array.isArray(allowedColors) &&
      allowedColors.length > 0 &&
      collection?.toLowerCase() !== "jewellery"
    ) {
      const normalizedColors = [
        ...new Set(
          allowedColors
            .filter((value) => typeof value === "string")
            .map((value) => value.trim().toLowerCase())
            .filter(Boolean)
        ),
      ];

      if (normalizedColors.length > 0) {
        query += `
          AND LOWER(TRIM(color)) = ANY($${index}::text[])
        `;

        values.push(normalizedColors);
        index++;
      }
    }

    if (size) {
      query += `
        AND EXISTS (
          SELECT 1
          FROM unnest(sizes) AS s
          WHERE LOWER(s) = LOWER($${index})
        )
      `;

      values.push(size);
      index++;
    }

    if (
      maxPrice !== undefined &&
      Number.isFinite(Number(maxPrice)) &&
      Number(maxPrice) > 0
    ) {
      query += ` AND price <= $${index}`;
      values.push(Number(maxPrice));
      index++;
    }

    // Do not exclude previously recommended products
    // when the customer explicitly requests all colours.
    const validExcludedIds = showAllColors
      ? []
      : [
          ...new Set(
            excludeProductIds
              .filter(
                (id) => Number.isInteger(Number(id)) && Number(id) > 0
              )
              .map(Number)
          ),
        ];

    if (validExcludedIds.length > 0) {
      query += ` AND id != ALL($${index}::int[])`;
      values.push(validExcludedIds);
      index++;
    }

    query += showAllColors
      ? ` ORDER BY created_at DESC`
      : ` ORDER BY created_at DESC LIMIT 8`;

    const result = await pool.query(query, values);

    console.log("AGENT PRODUCT SEARCH EXECUTED");

    console.log("SEARCH FILTERS:", {
      category,
      color: exactColor,
      collection,
      skinTone: showAllColors ? undefined : skinTone,
      allowedColors: showAllColors ? undefined : allowedColors,
      size,
      maxPrice,
      showAllColors,
      excludeProductIds: validExcludedIds,
    });

    console.log("PRODUCTS FOUND:", result.rows.length);

    return {
      success: true,
      count: result.rows.length,
      products: result.rows,
    };
  } catch (error) {
    console.error("Agent product search error:", error);

    return {
      success: false,
      message: "Unable to search products right now.",
      products: [],
    };
  }
};



