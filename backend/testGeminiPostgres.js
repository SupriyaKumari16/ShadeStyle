
import dotenv from "dotenv";

dotenv.config();

const testGeminiPostgres = async () => {
  let pool;

  try {
    console.log("\n========== SHEDI GEMINI + POSTGRESQL TEST ==========\n");

    // 1. Check API key
    if (!process.env.GEMINI_API_KEY) {
      throw new Error("GEMINI_API_KEY missing in backend .env");
    }

    console.log("1. Gemini API key found.");

    // 2. Import PostgreSQL connection
    const { pool: dbPool } = await import("./config/db.js");
    pool = dbPool;

    // 3. Test PostgreSQL
    console.log("\n2. Testing PostgreSQL...");

    const dbResult = await pool.query(`
      SELECT
        id,
        name,
        price,
        category,
        collection_type AS "collectionType",
        color,
        sizes,
        skin_tones AS "skinTones",
        image
      FROM products
      ORDER BY id DESC
      LIMIT 5
    `);

    console.log("PostgreSQL connected successfully!");
    console.log("Products fetched:", dbResult.rows.length);
    console.log("\nACTUAL PRODUCTS FROM POSTGRESQL:\n");

console.table(
  dbResult.rows.map((product) => ({
    id: product.id,
    name: product.name,
    price: product.price,
    collection: product.collectionType,
    color: product.color,
  }))
);

    if (dbResult.rows.length === 0) {
      throw new Error("No products found in PostgreSQL.");
    }

    // 4. Initialize Gemini
    console.log("\n3. Initializing Gemini...");

    const { GoogleGenAI } = await import("@google/genai");

    const ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      apiVersion: "v1beta",
    });

    console.log("Gemini initialized successfully!");

    // 5. Send actual database products to Gemini
    console.log("\n4. Sending PostgreSQL products to Gemini...");

    const products = dbResult.rows;

    const prompt = `
You are SHEDI, an AI fashion stylist for ShadeStyles.

Below is the actual product data retrieved from PostgreSQL:

${JSON.stringify(products, null, 2)}

Customer message:
Suggest some products from our collection.

Rules:
- Use ONLY the products provided above.
- Never invent product names or prices.
- Mention the actual product name and price.
- Keep your response friendly and concise.
- If no suitable product exists, say so honestly.
`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
    });

    console.log("\n========== GEMINI RESPONSE ==========\n");
    console.log(response.text || "Gemini returned an empty response.");

    console.log("\n========== TEST COMPLETED ==========\n");

  } catch (error) {
    console.error("\n========== TEST FAILED ==========\n");
    console.error("Error:", error.message);

    if (error.status) {
      console.error("Status:", error.status);
    }

    if (error.errorDetails) {
      console.error("Details:", error.errorDetails);
    }

  } finally {
    if (pool) {
      await pool.end();
    }
  }
};

testGeminiPostgres();
