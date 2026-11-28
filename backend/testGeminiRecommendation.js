
import dotenv from "dotenv";
dotenv.config();

import { pool } from "./config/db.js";
import { generateGeminiRecommendations } from "./services/geminiRecommendationService.js";

const testGeminiRecommendation = async () => {
  try {
    console.log("\n--- SHEDI GEMINI RECOMMENDATION TEST ---\n");

    // Step 1: Fetch real products from PostgreSQL
    const result = await pool.query(`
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
      WHERE LOWER(collection_type) = 'traditional'
      ORDER BY created_at DESC
      LIMIT 8
    `);

    const databaseProducts = result.rows;

    console.log("PRODUCTS FETCHED:", databaseProducts.length);

    if (databaseProducts.length === 0) {
      throw new Error("No products found in PostgreSQL.");
    }

    // Step 2: Send customer request to Gemini
    const customerMessage =
      "Suggest a beautiful traditional outfit for a wedding under ₹2000.";

    console.log("\nCUSTOMER REQUEST:", customerMessage);

    const recommendation = await generateGeminiRecommendations(
      customerMessage,
      databaseProducts
    );

    // Step 3: Display structured response
    console.log("\n--- GEMINI RESPONSE ---");
    console.log(JSON.stringify(recommendation, null, 2));

    // Step 4: Verify every recommended product belongs to PostgreSQL results
    const allowedIds = databaseProducts.map((product) =>
      Number(product.id)
    );

    const allProductsVerified = recommendation.products.every(
      (product) => allowedIds.includes(Number(product.id))
    );

    console.log("\n--- VALIDATION ---");
    console.log("JSON RESPONSE RECEIVED:", Boolean(recommendation.message));
    console.log("PRODUCTS VERIFIED:", allProductsVerified);
    console.log("RECOMMENDED PRODUCTS:", recommendation.products.length);

    if (!allProductsVerified) {
      throw new Error("A product was returned that was not in the database list.");
    }

    console.log("\n✅ GEMINI RECOMMENDATION TEST COMPLETED.");

  } catch (error) {
    console.error("\n❌ TEST FAILED:", error.message);
  } finally {
    await pool.end();
  }
};

testGeminiRecommendation();
