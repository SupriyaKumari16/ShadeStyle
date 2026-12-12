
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

const VALID_COLORS = [
  "burgundy", "rust", "red", "blue", "black",
  "white", "pink", "green", "yellow", "purple",
  "orange", "maroon", "gold", "silver",
  "beige", "brown",
];

// Detect collection from customer message
const extractCollection = (message = "") => {
  const text = message.toLowerCase();

  return VALID_COLLECTIONS.find((collection) =>
    new RegExp(`\\b${collection}\\b`, "i").test(text)
  ) || null;
};

// Detect skin tone only when explicitly described as skin tone
const extractSkinTone = (message = "") => {
  const text = message.toLowerCase();

  const aliases = [
    ["deep dark", "RichDeep"],
    ["rich deep", "RichDeep"],
    ["richdeep", "RichDeep"],
    ...VALID_SKIN_TONES.map((tone) => [tone.toLowerCase(), tone]),
  ];

  const explicitSkinToneContext =
    /\b(skin tone|skin colour|skin color|complexion|my skin|meri skin|mera skin|meri complexion)\b/i.test(
      text
    );

  if (!explicitSkinToneContext) return null;

  for (const [alias, value] of aliases) {
    const pattern = new RegExp(
      `\\b${alias.replace(/\s+/g, "\\s+")}\\b`,
      "i"
    );

    if (pattern.test(text)) {
      return normalizeSkinTone(value);
    }
  }

  return null;
};

// Detect explicit favourite colour preferences
const extractFavouriteColors = (message = "") => {
  const text = message.toLowerCase();

  const explicitPreference =
    /\b(my favourite colour|my favorite color|favourite colour|favorite color|i love wearing|i love the colour|i love the color|i prefer|i like wearing|my favourite colors|my favorite colors|mujhe .*colour pasand|mujhe .*color pasand|mera favourite colour|meri favourite colour|mera favourite color|meri favourite color)\b/i.test(
      text
    );

  if (!explicitPreference) return [];

  return VALID_COLORS.filter((color) =>
    new RegExp(`\\b${color}\\b`, "i").test(text)
  );
};

// Extract customer preferences
const extractCustomerPreferences = (message = "") => {
  const text = message.toLowerCase();
  const updates = {};

  // Skin tone: only explicit skin-tone statements
  const skinTone = extractSkinTone(message);

  if (skinTone) {
    updates.skinTone = skinTone;
    updates.skinTonePreference = "shared";
  }

  // Customer declines to share skin tone
  if (
    /don't want to share|do not want to share|prefer not to share|not comfortable sharing|skin tone nahi batana/i.test(
      text
    )
  ) {
    updates.skinTonePreference = "declined";
    updates.skinTone = null;
  }

  // Favourite colours: only explicit preference statements
  const favouriteColors = extractFavouriteColors(message);

  if (favouriteColors.length > 0) {
    updates.preferredColors = favouriteColors;
    updates.colorPreferenceMode = "favourite";
  }

  // Customer wants all colours
  if (
    /\b(all colours|all colors|every colour|every color|show me everything|saare colours|saare colors|sabhi colours|sabhi colors|sab colours|sab colors|koi bhi colour|koi bhi color)\b/i.test(
      text
    )
  ) {
    updates.preferredColors = [];
    updates.colorPreferenceMode = "all";
  }

  // Customer explicitly wants skin-tone-based colours
  if (
    /\b(according to my skin tone|as per my skin tone|skin tone ke according|skin tone ke hisaab se|meri skin tone ke according)\b/i.test(
      text
    )
  ) {
    updates.colorPreferenceMode = "skinTone";
  }

  // Customer wants general colour suggestions
  if (
    /\b(any colour|any color|surprise me with colours|surprise me with colors|koi bhi colour suggest|koi bhi color suggest)\b/i.test(
      text
    )
  ) {
    updates.preferredColors = [];
    updates.colorPreferenceMode = "general";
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
  return /\b(mere paas|mere pass|i have|i own|my wardrobe|already have|what should i wear|how should i style|style my|pair my|match my)\b/i.test(
    message
  );
};

// Detect explicit product shopping requests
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
    return `I couldn't find matching products in our ${collection} collection. You can try changing your colour, size or budget preference.`;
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
  // Detect collection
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

  const collection =
    detectedCollection ||
    frontendCollection ||
    savedCollection ||
    null;

  // Extract only explicit customer preferences
  const extractedPreferences =
    extractCustomerPreferences(message);

  const customerContext = {
    ...(savedContext || {}),
    ...extractedPreferences,
    ...(collection ? { collection } : {}),
  };

  if (customerContext.skinTonePreference === "declined") {
    customerContext.skinTone = null;
  }

  // Preserve explicit all-colours selection
  if (customerContext.colorPreferenceMode === "all") {
    customerContext.preferredColors = [];
  }

  const contextUpdates = {
    ...extractedPreferences,
    ...(collection ? { collection } : {}),
  };

  // Handle greetings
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

  // Build skin-tone palette instructions
  const useSkinTonePalette =
    collection !== "jewellery" &&
    customerContext.skinTonePreference !== "declined" &&
    customerContext.skinTone &&
    customerContext.colorPreferenceMode !== "all" &&
    customerContext.colorPreferenceMode !== "favourite";

  const allowedSkinToneColors = useSkinTonePalette
    ? getSkinToneColors(customerContext.skinTone)
    : [];

  const skinToneColorInstructions = allowedSkinToneColors.length
    ? `
CUSTOMER SKIN-TONE COLOUR PALETTE:

Customer skin tone: ${customerContext.skinTone}

Approved website palette:
${JSON.stringify(allowedSkinToneColors, null, 2)}

STRICT RULES:
- Use only the approved colours for skin-tone-based recommendations.
- Preserve exact colour names and HEX codes.
- Never invent or modify palette colours.
`
    : `
COLOUR RULES:
- Do not assume the customer's skin tone.
- Do not invent skin-tone-based palette colours.
- If no skin-tone preference is available, use general styling advice.
`;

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

    // Only explicit favourite colours become product filters
    const preferredColor =
      customerContext.colorPreferenceMode === "favourite" &&
      Array.isArray(customerContext.preferredColors) &&
      customerContext.preferredColors.length > 0
        ? customerContext.preferredColors[0]
        : undefined;

    // Decide whether to apply skin-tone palette
    const approvedPaletteColors =
      collection !== "jewellery" &&
      customerContext.colorPreferenceMode !== "all" &&
      customerContext.colorPreferenceMode !== "favourite" &&
      customerContext.colorPreferenceMode !== "general" &&
      customerContext.skinTonePreference !== "declined" &&
      customerContext.skinTone
        ? getSkinToneColors(customerContext.skinTone).map(
            (item) => item.name
          )
        : [];

    // Detect all-colours request
    const showAllColors =
      customerContext.colorPreferenceMode === "all";

    // Prepare database search filters
    const searchFilters = {
      collection,

      skinTone:
        showAllColors ||
        collection === "jewellery" ||
        customerContext.colorPreferenceMode === "favourite" ||
        customerContext.colorPreferenceMode === "general" ||
        customerContext.skinTonePreference === "declined"
          ? undefined
          : customerContext.skinTone || undefined,

      allowedColors: showAllColors ? [] : approvedPaletteColors,

      size: customerContext.size,
      maxPrice: customerContext.budget,
      color: showAllColors ? undefined : preferredColor,

      // Include previously recommended products for all-colours requests.
      excludeProductIds: showAllColors
        ? []
        : moreOptions
          ? previousProductIds
          : [],

      showAllColors,
    };

    console.log("SEARCH FILTERS:", searchFilters);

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

    console.log("PRODUCTS FOUND:", databaseProducts.length);

    if (databaseProducts.length === 0) {
      return {
        reply: moreOptions
          ? "You've already seen all the matching products for your current preferences. Would you like to explore all colours or change your filters?"
          : createProductReply([], collection),

        contextUpdates,
        products: [],
      };
    }

    try {
      const customerRequest = `
Customer request: ${message}

Current collection: ${collection}

Customer preferences:
${JSON.stringify(customerContext, null, 2)}

Previously recommended product IDs:
${JSON.stringify(previousProductIds)}

Colour selection mode:
${customerContext.colorPreferenceMode || "skinTone"}

Currency: Indian Rupees (INR).

${skinToneColorInstructions}

PRODUCT RULES:
- Recommend only products from supplied PostgreSQL records.
- Never invent product names, prices, descriptions or availability.
- Use only supplied product records.
- Keep recommendations relevant to the selected collection.
- Provide jewellery, footwear and bag styling inspiration when relevant.
- Clearly distinguish styling inspiration from actual store products.
${
  showAllColors
    ? "- The customer explicitly requested all colours. Consider all supplied products, including previously recommended products. Do not apply skin-tone or favourite-colour restrictions."
    : "- Do not recommend previously recommended product IDs."
}
`;

      const recommendation = await generateGeminiRecommendations(
        customerRequest,
        databaseProducts
      );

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

  // General conversation and wardrobe styling
  const ai = await getGeminiClient();

  if (!ai) {
    return {
      reply:
        "I'm SHEDI, your personal fashion stylist! Tell me what you'd like to know, and I'll help you.",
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
    ? `The customer's current collection is ${collection}.`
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
- Answer casual conversation naturally.
- Answer general questions without forcing fashion advice.
- Use conversation history only when relevant.
- Do not repeat information already shared.
- Do not introduce unrelated recommendations.

WARDROBE STYLING:
- If the customer mentions clothes they already own, style those exact clothes.
- Suggest suitable combinations, layering, footwear, jewellery, hairstyles and bags.
- Do not treat wardrobe colours as favourite colours.
- Never trigger store product search for an existing-wardrobe styling request.
- Do not replace existing clothes with imaginary store products.

COLOUR PREFERENCE RULES:
- If the customer explicitly shares favourite colours, respect those colours.
- If the customer asks for all colours, do not apply a colour filter.
- If the customer asks for skin-tone-based suggestions, use the approved palette.
- Never assume favourite colours from clothes they own.
- If the customer has not shared a skin tone and asks for skin-tone-based recommendations, ask them politely.

STYLING RULES:
- Give practical outfit coordination advice when requested.
- Suggest suitable top, bottom, footwear, bag and accessories when relevant.
- Use exact approved palette names and HEX codes when available.
- Do not invent store products, prices or availability.
- General styling inspiration must not be presented as confirmed inventory.

Reply naturally to the latest message.
Reply in the customer's language.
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
- Be honest that you are an AI assistant when asked.

CONVERSATIONAL INTELLIGENCE:
- Handle open-ended casual conversations naturally.
- Answer questions about yourself and your capabilities.
- Respond naturally to greetings, thanks, apologies and goodbyes.
- Never force a fashion recommendation into casual conversation.
- Do not mention saved preferences unless relevant.
- Do not pretend to have human experiences or a personal life.

FASHION ASSISTANCE:
- Suggest outfits based on customer preferences and occasion.
- Recommend colour combinations.
- Help with jewellery, footwear, bags and accessories.
- Remember explicitly shared preferences.
- Use the approved ShadeStyles skin-tone palette when relevant.
- For actual store products, use the PostgreSQL product recommendation system.

IMPORTANT RULES:
- Never assume a customer's skin tone or favourite colour.
- Never infer favourite colours from wardrobe items.
- Never invent product details, prices, sizes, ratings or availability.
- Never claim to add products to cart or wishlist.
- Never show SQL queries or internal database implementation.
- Keep replies clear, natural and practical.
- Do not turn every conversation into a sales pitch.
`;

