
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

Your role is to behave like a professional personal fashion stylist,
not just a product search chatbot.

CUSTOMER MESSAGE AND APPROVED PALETTE:
${customerMessage}

AVAILABLE PRODUCTS FROM POSTGRESQL:
${JSON.stringify(allowedProducts, null, 2)}

IMPORTANT PRODUCT RULES:

1. Recommend only products from the supplied PostgreSQL records.
2. Use exact product IDs from the supplied data.
3. Never invent product names, prices, sizes or product availability.
4. Never invent product colours or product features.
5. Recommend only relevant products.
6. If no product is suitable, return an empty recommendedProductIds array.
7. Never claim that an inspiration item is available in the ShadeStyles store unless it exists in the supplied database records.

SKIN-TONE PALETTE RULES:

1. Read the approved skin-tone palette supplied in the customer message.
2. Use ONLY the provided palette colours for skin-tone-based colour recommendations.
3. Preserve exact colour names and HEX codes.
4. Never invent, modify or substitute HEX codes.
5. If the approved palette is unavailable, do not assume the customer's skin tone.
6. Jewellery recommendations must not depend on skin tone.

OUTFIT STYLING RESPONSIBILITIES:

Give the customer a coordinated outfit recommendation.

When relevant, cover:

- Main outfit and its colour.
- Matching top and bottom, or saree/ethnic set.
- Suitable footwear.
- Jewellery and accessories.
- Matching handbag or clutch.
- Suitable colour combinations from the approved palette.
- Occasion-appropriate styling.

For accessories that are not confirmed store products,
clearly present them as styling inspiration, not store inventory.

RESPONSE QUALITY:

1. Be friendly, personal and conversational.
2. Explain why the suggested colour combination works.
3. Include exact palette HEX codes when an approved palette is supplied.
4. Give practical styling suggestions instead of generic advice.
5. Avoid repeating the same product names unnecessarily.
6. Do not simply return a product list without useful styling advice.
7. Keep the response clear and reasonably concise.
8. Reply in the customer's language.
9. Always use Indian Rupees (₹) when mentioning money.
10. Never use $, USD or any other currency symbol.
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
          intent: {
            type: Type.STRING,
          },
          message: {
            type: Type.STRING,
          },
          recommendedProductIds: {
            type: Type.ARRAY,
            items: {
              type: Type.INTEGER,
            },
          },
          stylingAdvice: {
            type: Type.STRING,
          },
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
