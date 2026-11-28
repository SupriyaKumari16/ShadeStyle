
import { GoogleGenAI, Type } from "@google/genai";

const getGeminiClient = () => {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY is missing.");
  }

  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    apiVersion: "v1beta",
  });
};

export const generateGeminiRecommendations = async (
  customerMessage,
  databaseProducts
) => {
  if (!customerMessage || typeof customerMessage !== "string") {
    throw new Error("A valid customer message is required.");
  }

  if (!Array.isArray(databaseProducts) || databaseProducts.length === 0) {
    return {
      intent: "product_recommendation",
      message: "I couldn't find any products to recommend right now.",
      stylingAdvice: "",
      products: [],
    };
  }

  const ai = getGeminiClient();

  // Only PostgreSQL products are allowed.
  const allowedProducts = databaseProducts.map((product) => ({
    id: Number(product.id),
    name: product.name,
    price: Number(product.price),
    category: product.category,
    collectionType: product.collectionType,
    color: product.color,
    sizes: product.sizes,
    skinTones: product.skinTones,
  }));

  const prompt = `
You are SHEDI, the personal AI fashion stylist for ShadeStyles.

CUSTOMER MESSAGE:
${customerMessage}

AVAILABLE PRODUCTS FROM POSTGRESQL:
${JSON.stringify(allowedProducts, null, 2)}

INSTRUCTIONS:
1. Understand the customer's fashion request.
2. Recommend only products from the supplied database list.
3. Use exact product IDs from the supplied data.
4. Never invent product names, prices, sizes or colors.
5. Recommend only relevant products.
6. If no product is suitable, return an empty recommendedProductIds array.
7. Give friendly and practical styling advice.
8. Keep the response concise.
9. Always use Indian Rupees (₹) when mentioning money.
10. Never use $, USD, or any other currency symbol.
11. Do not invent or convert product prices.
12. Return valid JSON matching the required schema.
`;

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          intent: { type: Type.STRING },
          message: { type: Type.STRING },
          recommendedProductIds: {
            type: Type.ARRAY,
            items: { type: Type.INTEGER },
          },
          stylingAdvice: { type: Type.STRING },
        },
        required: [
          "intent",
          "message",
          "recommendedProductIds",
          "stylingAdvice",
        ],
      },
    },
  });

  const rawText = response.text;

  if (!rawText) {
    throw new Error("Gemini returned an empty response.");
  }

  const aiResult = JSON.parse(rawText);

  if (!aiResult || typeof aiResult !== "object") {
    throw new Error("Gemini returned an invalid response.");
  }

  const productMap = new Map(
    allowedProducts.map((product) => [product.id, product])
  );

  const requestedIds = Array.isArray(aiResult.recommendedProductIds)
    ? aiResult.recommendedProductIds
    : [];

  const verifiedIds = [...new Set(requestedIds)].filter(
    (id) => Number.isInteger(id) && productMap.has(id)
  );

  // Return original PostgreSQL product records.
  const verifiedProducts = verifiedIds.map((id) =>
    databaseProducts.find(
      (product) => Number(product.id) === id
    )
  );

  // Correct accidental dollar symbols in INR-based responses.
  const formatINR = (value) =>
    typeof value === "string"
      ? value.replace(/\$\s*(?=\d)/g, "₹")
      : "";

  return {
    intent:
      typeof aiResult.intent === "string"
        ? aiResult.intent
        : "product_recommendation",
    message:
      formatINR(aiResult.message) ||
      "Here are some recommendations from our collection.",
    stylingAdvice: formatINR(aiResult.stylingAdvice),
    products: verifiedProducts,
  };
};
