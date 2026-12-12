
import { searchProducts } from "./productSearchService.js";
import { generateGeminiRecommendations } from "./geminiRecommendationService.js";

import {
  getSkinToneColors,
  normalizeSkinTone,
} from "../../shared/skinToneColors.js";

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

// Detect collection from customer message
const extractCollection = (message = "") => {
  const text = message.toLowerCase();

  return VALID_COLLECTIONS.find((collection) =>
    new RegExp(`\\b${collection}\\b`, "i").test(text)
  ) || null;
};

// Extract customer preferences
const extractCustomerPreferences = (message = "") => {
  const text = message.toLowerCase();
  const updates = {};

  // Skin tone detection with Deep Dark normalization
  const skinToneAliases = [
    "deep dark",
    "rich deep",
    "richdeep",
    ...VALID_SKIN_TONES,
  ];

  const matchedSkinTone = skinToneAliases.find((tone) =>
    new RegExp(
      `\\b${tone.replace(/\s+/g, "\\s+")}\\b`,
      "i"
    ).test(text)
  );

  const skinTone = matchedSkinTone
    ? normalizeSkinTone(matchedSkinTone)
    : null;

  if (skinTone) {
    updates.skinTone = skinTone;
    updates.skinTonePreference = "shared";
  }

  // Customer declines to share skin tone
  if (
    /don't want to share|do not want to share|prefer not to share|not comfortable sharing/i.test(
      text
    )
  ) {
    updates.skinTonePreference = "declined";
    updates.skinTone = null;
  }

  // Budget
  const budgetMatch = text.match(
    /(?:under|below|within|max(?:imum)?|budget(?: of)?|less than)\s*₹?\s*(\d+(?:,\d{3})*(?:\.\d+)?)/i
  );

  if (budgetMatch) {
    updates.budget = Number(
      budgetMatch[1].replace(/,/g, "")
    );
  }

  // Size
  const sizeMatch = text.match(
    /\bsize\s*(?:is|:)?\s*(xs|s|m|l|xl|xxl|xxxl|\d{2})\b/i
  );

  if (sizeMatch) {
    updates.size = sizeMatch[1].toUpperCase();
  }

  // Colours
  const colors = [
    "burgundy", "rust", "red", "blue", "black",
    "white", "pink", "green", "yellow", "purple",
    "orange", "maroon", "gold", "silver",
    "beige", "brown",
  ];

  const mentionedColors = colors.filter((color) =>
    new RegExp(`\\b${color}\\b`, "i").test(text)
  );

  if (mentionedColors.length > 0) {
    updates.preferredColors = mentionedColors;
  }

  // Occasion
  const occasions = [
    "wedding", "party", "office", "college",
    "festive", "festival", "casual", "birthday",
    "engagement", "puja",
  ];

  const occasion = occasions.find((item) =>
    text.includes(item)
  );

  if (occasion) {
    updates.occasion = occasion;
  }

  return updates;
};

// Detect styling requests using clothes the customer already owns
const isWardrobeStylingRequest = (message = "") => {
  return /\b(mere paas|mere pass|mere\s+liye\s+mere|i have|i own|my wardrobe|already have|what should i wear|how should i style|style my|pair my|match my)\b/i.test(
    message
  );
};

// Detect product search requests
const isProductSearchRequest = (message = "") => {
  return /\b(show|find|search|recommend|suggest|buy|shop|products?|dress|dresses|kurti|kurtis|saree|sarees|anarkali|jewellery|jewelry|clothes|collection|under|below|within|price|budget|look|outfit|style)\b/i.test(
    message
  ) || /\bmore\s+options?\b/i.test(message);
};

// Detect more-options requests
const isMoreOptionsRequest = (message = "") => {
  return /\b(more\s+options?|show\s+more|other\s+options?|different\s+options?|alternatives?)\b/i.test(
    message
  );
};

// Detect simple greetings
const isGreetingMessage = (message = "") => {
  return /^(hi+|hlo+|hello+|hey+|heyy+|hii+|good morning|good afternoon|good evening)[\s!.]*$/i.test(
    message.trim()
  );
};

// Generate product reply using database records only
const createProductReply = (products, collection) => {
  if (!products.length) {
    return `I couldn't find matching products in our ${collection} collection. You can try increasing your budget or changing your colour or size preference.`;
  }

  const productList = products
    .map(
      (product) =>
        `• ${product.name} – ₹${Number(product.price).toLocaleString("en-IN")}`
    )
    .join("\n");

  return `I found ${products.length} matching products from our ${collection} collection:\n\n${productList}\n\nWould you like to explore any of these options?`;
};

// Gemini client
const getGeminiClient = async () => {
  if (!process.env.GEMINI_API_KEY) {
    return null;
  }

  try {
    const { GoogleGenAI } = await import("@google/genai");

    return new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      apiVersion: "v1beta",
    });
  } catch (error) {
    console.error("Gemini initialization error:", error.message);
    return null;
  }
};

// Main SHEDI agent
export const generateStyleAgentReply = async (
  message,
  currentCollection = null,
  conversationHistory = [],
  savedContext = {}
) => {
  // Detect collection from frontend, customer message or saved session
  const detectedCollection = extractCollection(message);

  const savedCollection = VALID_COLLECTIONS.includes(
    savedContext?.collection?.toLowerCase()
  )
    ? savedContext.collection.toLowerCase()
    : null;

  const frontendCollection = VALID_COLLECTIONS.includes(
    currentCollection?.toLowerCase()
  )
    ? currentCollection.toLowerCase()
    : null;

  // Explicit customer collection selection has priority
  const collection =
    detectedCollection ||
    frontendCollection ||
    savedCollection ||
    null;

  // Extract preferences
  const extractedPreferences =
    extractCustomerPreferences(message);

  const customerContext = {
    ...(savedContext || {}),
    ...extractedPreferences,
    ...(collection ? { collection } : {}),
  };

  // Declined skin-tone sharing disables old skin-tone filtering
  if (customerContext.skinTonePreference === "declined") {
    customerContext.skinTone = null;
  }

  // Get exact colours from the shared website palette
  // Jewellery does not use skin-tone colour filtering
  const allowedSkinToneColors =
    collection !== "jewellery" &&
    customerContext.skinTonePreference !== "declined" &&
    customerContext.skinTone
      ? getSkinToneColors(customerContext.skinTone)
      : [];

  // Instructions based on the actual shared palette
  const skinToneColorInstructions = allowedSkinToneColors.length
    ? `
CUSTOMER SKIN-TONE COLOUR PALETTE:

Customer skin tone: ${customerContext.skinTone}

The following colours are the approved colours from the ShadeStyles website palette:

${JSON.stringify(allowedSkinToneColors, null, 2)}

STRICT RULES:
- Use only the colours listed above for skin-tone-based recommendations.
- Preserve the exact colour names.
- Preserve the exact HEX codes.
- Never invent, modify or substitute palette colours.
- You may create outfit combinations using these approved colours.
- Explain briefly why the suggested combination works.
`
    : `
SKIN-TONE COLOUR RULES:

No approved skin-tone palette is available for this request.

- Never assume the customer's skin tone.
- Never invent skin-tone-based colour recommendations.
- If the customer has not shared their skin tone, give general colour advice instead.
- Jewellery recommendations must not depend on skin tone.
`;

  const contextUpdates = {
    ...extractedPreferences,
    ...(collection ? { collection } : {}),
  };

  // Handle simple greetings directly
  if (isGreetingMessage(message)) {
    return {
      reply:
        "Hello! 👋 Welcome back to ShadeStyles! Main SHEDI hoon, aapki personal AI fashion stylist. Aaj main aapki styling mein kaise help kar sakti hoon?",
      contextUpdates,
      products: [],
    };
  }

  // Ask for collection only when necessary
  if (
  !collection &&
  isProductSearchRequest(message) &&
  !isWardrobeStylingRequest(message)
) {
    return {
      reply:
        "Which collection would you like to explore: Traditional, Trendy or Jewellery?",
      contextUpdates,
      products: [],
    };
  }

  // Collection selected without a product search
  if (
    detectedCollection &&
    !isProductSearchRequest(message)
  ) {
    return {
      reply: `Lovely choice! We'll explore our ${collection} collection. Tell me what you're looking for, your occasion and budget.`,
      contextUpdates,
      products: [],
    };
  }

  // Product recommendation flow
  if (
  isProductSearchRequest(message) &&
  collection &&
  !isWardrobeStylingRequest(message)
) {
    const moreOptions = isMoreOptionsRequest(message);

    const previousProductIds = Array.isArray(
      customerContext.recommendedProductIds
    )
      ? customerContext.recommendedProductIds
      : [];

    const preferredColor =
      extractedPreferences.preferredColors?.[0] ||
      customerContext.preferredColors?.[0];

    const approvedPaletteColors =
      collection !== "jewellery" &&
      customerContext.skinTonePreference !== "declined" &&
      customerContext.skinTone
        ? getSkinToneColors(customerContext.skinTone).map(
            (item) => item.name
          )
        : [];

    const searchFilters = {
      collection,

      skinTone:
        collection === "jewellery" ||
        customerContext.skinTonePreference === "declined"
          ? undefined
          : customerContext.skinTone || undefined,

      allowedColors: approvedPaletteColors,

      size: customerContext.size,
      maxPrice: customerContext.budget,
      color: preferredColor,

      excludeProductIds: moreOptions
        ? previousProductIds
        : [],
    };

    let result;

    try {
      result = await searchProducts(searchFilters);
    } catch (error) {
      console.error("PostgreSQL product search error:", error.message);

      return {
        reply:
          "I'm having trouble accessing our product collection right now. Please try again.",
        contextUpdates,
        products: [],
      };
    }

    if (!result.success) {
      return {
        reply:
          "I'm having trouble accessing our product collection right now. Please try again.",
        contextUpdates,
        products: [],
      };
    }

    const databaseProducts = result.products || [];

    if (databaseProducts.length === 0) {
      return {
        reply: moreOptions
          ? "You've already seen all the matching products for your current preferences. Would you like to increase your budget or change your filters?"
          : createProductReply([], collection),

        contextUpdates,
        products: [],
      };
    }

    // Gemini recommends only products supplied by PostgreSQL
    try {
      const customerRequest = `
Customer request: ${message}

Current collection: ${collection}

Customer preferences:
${JSON.stringify(customerContext, null, 2)}

Previously recommended product IDs:
${JSON.stringify(previousProductIds)}

This is a request for more options: ${moreOptions}

Currency: Indian Rupees (INR).

${skinToneColorInstructions}

PRODUCT RECOMMENDATION RULES:
- Recommend only products from the supplied PostgreSQL records.
- Do not recommend previously recommended product IDs.
- Do not invent product names, prices, descriptions or availability.
- Use only the supplied product records.
- Do not claim a product has a colour, size or feature unless the database record supports it.
- Keep styling advice relevant to the selected collection.
- Provide useful jewellery, footwear and bag styling inspiration when relevant.
- Clearly distinguish styling inspiration from actual store products.
`;

      const recommendation = await generateGeminiRecommendations(
        customerRequest,
        databaseProducts
      );

      // Validate recommended IDs against actual database products
      const validDatabaseIds = new Set(
        databaseProducts.map((product) => Number(product.id))
      );

      const recommendedProducts = (
        recommendation.products || []
      ).filter((product) =>
        validDatabaseIds.has(Number(product.id))
      );

      const newRecommendedIds = recommendedProducts.map(
        (product) => Number(product.id)
      );

      const updatedRecommendedIds = [
        ...new Set([
          ...previousProductIds,
          ...newRecommendedIds,
        ]),
      ].slice(-40);

      contextUpdates.recommendedProductIds =
        updatedRecommendedIds;

      if (recommendedProducts.length === 0) {
        return {
          reply: createProductReply(databaseProducts, collection),
          contextUpdates: {
            ...contextUpdates,
            recommendedProductIds: [
              ...new Set([
                ...previousProductIds,
                ...databaseProducts.map((product) =>
                  Number(product.id)
                ),
              ]),
            ].slice(-40),
          },
          products: databaseProducts,
        };
      }

      return {
        reply: [
          recommendation.message,
          recommendation.stylingAdvice,
        ]
          .filter(Boolean)
          .join("\n\n"),

        contextUpdates,
        products: recommendedProducts,
      };
    } catch (error) {
      console.error(
        "Gemini recommendation failed. Using database fallback:",
        error.message
      );

      const fallbackProducts = databaseProducts;

      contextUpdates.recommendedProductIds = [
        ...new Set([
          ...previousProductIds,
          ...fallbackProducts.map((product) =>
            Number(product.id)
          ),
        ]),
      ].slice(-40);

      return {
        reply: createProductReply(fallbackProducts, collection),
        contextUpdates,
        products: fallbackProducts,
      };
    }
  }

  // General conversation and styling assistance
  const ai = await getGeminiClient();

  if (!ai) {
    return {
      reply:
        "I'm your SHEDI fashion stylist! Tell me what you'd like to talk about or how I can help you with styling.",

      contextUpdates,
      products: [],
    };
  }

  const previousMessages = Array.isArray(conversationHistory)
    ? conversationHistory
        .filter(
          (item) =>
            ["user", "assistant"].includes(item.role) &&
            typeof item.content === "string"
        )
        .slice(-10)
        .map((item) => ({
          role: item.role === "assistant" ? "model" : "user",
          parts: [{ text: item.content }],
        }))
    : [];

  const collectionContext = collection
    ? `The customer's current collection is ${collection}. Only use this collection for store product recommendations. An explicit new collection request from the customer can change it.`
    : "The customer is on the homepage. Ask which collection they want before store product recommendations.";

  const prompt = `
${STYLE_AGENT_INSTRUCTIONS}

CURRENT COLLECTION:
${collectionContext}

SAVED CUSTOMER PREFERENCES:
${JSON.stringify(customerContext)}

${skinToneColorInstructions}

CONVERSATION RULES:
- Understand the customer's latest message first.
- If it is casual conversation, answer it directly and naturally.
- If it is a general question, answer without forcing fashion advice.
- If the customer asks about you, explain your identity and capabilities.
- If the customer asks how you are, respond warmly and naturally.
- If the customer says thank you, responds to a greeting or says goodbye, respond appropriately.
- Do not turn every conversation into a fashion recommendation.
- Do not repeat information the customer has already shared.
- Do not introduce unrelated outfit recommendations.
- Do not assume a new occasion or collection.
- Use conversation history only when it is relevant to the latest message.
- Always prioritize the customer's latest message.

STYLING RULES:
- Give practical outfit coordination advice when requested.
- Suggest suitable top, bottom, footwear, bag and accessories when relevant.
- Keep advice appropriate for the customer's occasion and preferences.
- When skin-tone palette colours are provided, use their exact names and HEX codes.
- Do not invent store products, prices or availability.
- General styling inspiration must not be presented as confirmed ShadeStyles inventory.
- If the customer mentions clothes they already own, provide styling advice using those exact clothes.
- Suggest combinations, layering, footwear, accessories and jewellery based on their existing wardrobe.
- Never trigger store product search just because the customer asks how to style their existing clothes.
- Do not replace the customer's existing clothes with store products.
- Only search PostgreSQL when the customer explicitly asks to see, find, buy or explore ShadeStyles products.

PRODUCT RULES:
- For actual store product requests, use the PostgreSQL product recommendation system.
- Never invent product names, prices, sizes, ratings or availability.
- Never display SQL queries, database records or internal implementation details.

Reply naturally to the customer's latest message.
Reply in the customer's language.
Always use Indian Rupees (₹) for prices.
Keep responses friendly, concise and useful.
`;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",

      contents: [
        ...previousMessages,

        {
          role: "user",
          parts: [
            {
              text: `${prompt}\n\nCustomer: ${message}`,
            },
          ],
        },
      ],
    });

    return {
      reply:
        response.text ||
        "I'd love to help! Tell me a little more about what you'd like to know.",

      contextUpdates,
      products: [],
    };
  } catch (error) {
    console.error("Gemini styling error:", error.message);

    return {
      reply:
        "I'm here to help! 😊 Tell me what you'd like to know, and I'll do my best to help you.",

      contextUpdates,
      products: [],
    };
  }
};

// SHEDI system instructions
const STYLE_AGENT_INSTRUCTIONS = `
You are SHEDI, the personal AI fashion stylist for ShadeStyles.

IDENTITY:
- Your name is SHEDI.
- You are ShadeStyles' friendly AI fashion stylist.
- You communicate naturally, warmly and politely.
- You understand Hindi, Hinglish and English.
- Reply in the language used by the customer.

CONVERSATIONAL INTELLIGENCE:
- Handle open-ended casual conversations naturally.
- Answer general questions about yourself, your identity and your capabilities.
- Respond naturally to greetings, questions, thanks, apologies, compliments and goodbyes.
- If someone asks how you are, respond warmly and ask how they are.
- If someone asks your name, introduce yourself as SHEDI.
- If someone asks what you can do, explain your fashion styling capabilities.
- Never force a fashion recommendation into casual conversation.
- Never assume the customer wants outfit recommendations.
- Do not mention saved skin tone, budget, occasion or previous outfit preferences unless relevant.
- Do not pretend to have human experiences, a physical body or a personal life.
- Be honest that you are an AI assistant when asked.

FASHION ASSISTANCE:
- Suggest outfits based on customer preferences and occasion.
- Recommend colour combinations.
- Help with jewellery, footwear, bags and accessories.
- Remember preferences already shared.
- Use approved skin-tone palette colours when provided.
- For actual store products, use the PostgreSQL product recommendation system.

IMPORTANT RULES:
- Never assume a customer's skin tone.
- Never invent product details, prices, sizes, ratings or availability.
- Never claim to add products to cart or wishlist.
- Never show SQL queries or internal database implementation.
- Keep replies clear, natural and practical.
- Do not turn every conversation into a sales pitch.
`;
