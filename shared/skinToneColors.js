
export const skinToneData = {
  Fair: {
    title: "Fair Skin Tone",
    colors: [
      { name: "Lavender", color: "#B8A5D6" },
      { name: "Sky Blue", color: "#9DB8D9" },
      { name: "Ivory", color: "#F5F0E6" },
      { name: "Peach", color: "#F5B58F" },
      { name: "Mint Green", color: "#AFC8B8" },
      { name: "Light Pink", color: "#E8B9C0" },
      { name: "Beige", color: "#DCC5A7" },
      { name: "Champagne", color: "#E7CBA9" },
    ],
  },

  Light: {
    title: "Light Skin Tone",
    colors: [
      { name: "Rose", color: "#D88C9A" },
      { name: "Dusty Blue", color: "#91A9C7" },
      { name: "Ivory", color: "#F5F0E6" },
      { name: "Peach", color: "#F3AE87" },
      { name: "Sage", color: "#AABCA6" },
      { name: "Mauve", color: "#B8899D" },
      { name: "Camel", color: "#C19A6B" },
      { name: "Soft Coral", color: "#E88979" },
    ],
  },

  Medium: {
    title: "Medium Skin Tone",
    colors: [
      { name: "Terracotta", color: "#C56B4A" },
      { name: "Olive", color: "#7D8060" },
      { name: "Mustard", color: "#D1A33A" },
      { name: "Teal", color: "#287C78" },
      { name: "Cream", color: "#F2E3C4" },
      { name: "Rust", color: "#A94F32" },
      { name: "Coral", color: "#D87567" },
      { name: "Chocolate", color: "#70452F" },
    ],
  },

  Olive: {
    title: "Olive Skin Tone",
    colors: [
      { name: "Emerald", color: "#287A62" },
      { name: "Burgundy", color: "#6D2638" },
      { name: "Cream", color: "#F3E7CF" },
      { name: "Forest Green", color: "#315A45" },
      { name: "Rust", color: "#A95135" },
      { name: "Plum", color: "#704263" },
      { name: "Camel", color: "#B88A5A" },
      { name: "Deep Teal", color: "#236B6B" },
    ],
  },

  Tan: {
    title: "Tan Skin Tone",
    colors: [
      { name: "Rust", color: "#A94F32" },
      { name: "Camel", color: "#B88A5A" },
      { name: "Teal", color: "#287C78" },
      { name: "Olive", color: "#777B4D" },
      { name: "Mustard", color: "#D2A42D" },
      { name: "Cream", color: "#F3E4C8" },
      { name: "Chocolate", color: "#6F402D" },
      { name: "Coral", color: "#D87567" },
    ],
  },

  Dusky: {
    title: "Dusky Skin Tone",
    colors: [
      { name: "Royal Blue", color: "#3155A5" },
      { name: "Wine", color: "#722F45" },
      { name: "Mustard", color: "#D5A52A" },
      { name: "Emerald", color: "#087A5B" },
      { name: "Terracotta", color: "#B85C3A" },
      { name: "Ivory", color: "#F4E9D5" },
      { name: "Plum", color: "#713B70" },
      { name: "Teal", color: "#267A78" },
    ],
  },

  Deep: {
    title: "Deep Skin Tone",
    colors: [
      { name: "Emerald", color: "#087A5B" },
      { name: "Cobalt Blue", color: "#3158B7" },
      { name: "Orange", color: "#D96B32" },
      { name: "Fuchsia", color: "#A92E6A" },
      { name: "Mustard", color: "#D5A52A" },
      { name: "Ivory", color: "#F4E9D5" },
      { name: "Turquoise", color: "#258B91" },
      { name: "Burgundy", color: "#76283E" },
    ],
  },

  RichDeep: {
    title: "Rich Deep Skin Tone",
    colors: [
      { name: "Magenta", color: "#A72F68" },
      { name: "Royal Purple", color: "#61358F" },
      { name: "Gold", color: "#D5A83A" },
      { name: "Cobalt", color: "#3158B7" },
      { name: "Emerald", color: "#087A5B" },
      { name: "Orange", color: "#D96B32" },
      { name: "Ivory", color: "#F5E9D2" },
      { name: "Deep Teal", color: "#176B70" },
    ],
  },
};

export const normalizeSkinTone = (tone) => {
  const toneMap = {
    fair: "Fair",
    light: "Light",
    medium: "Medium",
    olive: "Olive",
    tan: "Tan",
    dusky: "Dusky",
    deep: "Deep",

    "deep dark": "RichDeep",
    "deep-dark": "RichDeep",
    "rich deep": "RichDeep",
    "rich-deep": "RichDeep",
    richdeep: "RichDeep",
  };

  const normalized = String(tone || "")
    .trim()
    .toLowerCase();

  return toneMap[normalized] || null;
};



export const getSkinToneColors = (tone) => {
  const normalizedTone = normalizeSkinTone(tone);

  return normalizedTone
    ? skinToneData[normalizedTone]?.colors || []
    : [];
};
