
// import React from "react";
import { useNavigate, useParams } from "react-router-dom";
import styled from "styled-components";

import {
  skinToneData,
  normalizeSkinTone,
} from "../../../shared/skinToneColors.js";

// Collection images
import JewelleryImage from "../assets/yourbestcolorpage/Jewellery .webp";
import TraditionalImage from "../assets/yourbestcolorpage/Traditional.webp";
import TrendyImage from "../assets/yourbestcolorpage/Trendy.webp";

/* =========================================================
   SECTION
========================================================= */

const Section = styled.section`
  min-height: 100vh;
  width: 100%;
  padding: 7rem 5vw 6rem;
  box-sizing: border-box;
  background-color: ${(props) => props.theme.body};
  color: ${(props) => props.theme.text};
  position: relative;
`;

/* =========================================================
   HEADER
========================================================= */

const Header = styled.div`
  text-align: center;
  margin-bottom: 4rem;

  h1 {
    font-family: "Kaushan Script";
    font-size: ${(props) => props.theme.fontxxxl};
    font-weight: 400;
    color: #ffffff;
    margin: 0 0 2rem;
    line-height: 1.3;
  }

  p {
    font-size: ${(props) => props.theme.fontmd};
    color: #ffffff;
    opacity: 0.9;
    margin-top: 1.5rem;
  }

  @media (max-width: 64em) {
    h1 {
      font-size: ${(props) => props.theme.fontxxl};
    }
  }

  @media (max-width: 48em) {
    h1 {
      font-size: ${(props) => props.theme.fontxl};
    }

    p {
      font-size: ${(props) => props.theme.fontsm};
    }
  }
`;

/* =========================================================
   SKIN INFO
========================================================= */

const SkinInfo = styled.div`
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 0.7rem;
  margin-bottom: 1rem;

  .dot {
    width: 11px;
    height: 11px;
    border-radius: 50%;
    background-color: #c58b68;
  }

  span:last-child {
    font-size: ${(props) => props.theme.fontmd};
    font-weight: 600;
  }
`;

/* =========================================================
   COLORS TITLE
========================================================= */

const ColorsTitle = styled.h2`
  text-align: center;
  font-size: ${(props) => props.theme.fontxl};
  font-weight: 500;
  color: #ffffff;
  margin-bottom: 2rem;

  @media (max-width: 48em) {
    font-size: ${(props) => props.theme.fontlg};
  }
`;

/* =========================================================
   COLORS
========================================================= */

const Colors = styled.div`
  display: flex;
  justify-content: center;
  align-items: flex-start;
  gap: 2.2rem;
  flex-wrap: wrap;
  margin-bottom: 6rem;
`;

/* =========================================================
   COLOR DISPLAY
========================================================= */

const Color = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.7rem;
  border: none;
  background: transparent;
  padding: 0;
  font-family: inherit;
  color: ${(props) => props.theme.text};

  .circle {
    width: 5rem;
    height: 5rem;
    border-radius: 50%;
    background-color: ${(props) => props.$color};
    border: 1px solid rgba(0, 0, 0, 0.08);
    box-shadow: 0 8px 20px rgba(0, 0, 0, 0.08);
  }

  span {
    font-size: ${(props) => props.theme.fontxs};
    text-align: center;
  }

  @media (max-width: 48em) {
    .circle {
      width: 3.8rem;
      height: 3.8rem;
    }
  }
`;

/* =========================================================
   COLLECTION TITLE
========================================================= */

const CollectionsTitle = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 2rem;

  h2 {
  font-size: ${(props) => props.theme.fontxl};
  font-weight: 500;
  color: #ffffff;
}

button {
  color: #ffffff;
}

  button {
    border: none;
    background: transparent;
    color: ${(props) => props.theme.text};
    font-family: inherit;
    cursor: pointer;
    font-size: ${(props) => props.theme.fontsm};
    transition: opacity 0.3s ease;

    &:hover {
      opacity: 0.6;
    }
  }

  @media (max-width: 48em) {
    h2 {
      font-size: ${(props) => props.theme.fontlg};
    }
  }
`;

/* =========================================================
   COLLECTIONS
========================================================= */

const Collections = styled.div`
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 2rem;

  @media (max-width: 64em) {
    grid-template-columns: repeat(2, 1fr);
  }

  @media (max-width: 48em) {
    grid-template-columns: 1fr;
  }
`;

/* =========================================================
   COLLECTION CARD
========================================================= */

const CollectionCard = styled.div`
  position: relative;
  height: 28rem;
  overflow: hidden;
  border-radius: 1rem;
  background-color: ${(props) => props.theme.grey};
  cursor: pointer;

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
    transition: transform 0.6s ease;
  }

  &:hover img {
    transform: scale(1.06);
  }

  .overlay {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    padding: 2rem;
    color: #ffffff;

    background: linear-gradient(
      to top,
      rgba(0, 0, 0, 0.75),
      rgba(0, 0, 0, 0.05) 70%
    );
  }

  h3 {
    font-size: ${(props) => props.theme.fontxl};
    margin-bottom: 0.5rem;
  }

  p {
    font-size: ${(props) => props.theme.fontsm};
    opacity: 0.9;
  }

  @media (max-width: 48em) {
    height: 24rem;

    h3 {
      font-size: ${(props) => props.theme.fontlg};
    }
  }
`;

/* =========================================================
   COMPONENT
========================================================= */

const YourBestColors = () => {
  const { tone } = useParams();
  const navigate = useNavigate();

  // Existing shared skin-tone configuration
  const selectedTone = normalizeSkinTone(tone) || "Fair";

  const currentTone =
    skinToneData[selectedTone] || skinToneData.Fair;

  /* =======================================================
     TRENDY
  ======================================================= */

  const handleTrendyClick = () => {
    navigate(
      `/collections/trendy?skinTone=${encodeURIComponent(
        selectedTone
      )}`
    );
  };

  /* =======================================================
     TRADITIONAL
  ======================================================= */

  const handleTraditionalClick = () => {
    navigate(
      `/collections/traditional?skinTone=${encodeURIComponent(
        selectedTone
      )}`
    );
  };

  /* =======================================================
     JEWELLERY
  ======================================================= */

  const handleJewelleryClick = () => {
    navigate("/collections/jewellery");
  };

  /* =======================================================
     RENDER
  ======================================================= */

  return (
    <Section id="best-colors">
      <Header>
        <SkinInfo>
          <span className="dot" />
          <span>{currentTone.title}</span>
        </SkinInfo>

        <h1>Your Best Colors</h1>

        <p>
          Discover the shades that complement
          your natural skin tone.
        </p>
      </Header>

      {/* COLOR PALETTE */}

      <ColorsTitle>
        Recommended Shades
      </ColorsTitle>

      <Colors>
        {currentTone.colors.map((item) => (
          <Color
            key={item.name}
            $color={item.color}
          >
            <div className="circle" />
            <span>{item.name}</span>
          </Color>
        ))}
      </Colors>

      {/* COLLECTION TITLE */}

      <CollectionsTitle>
        <h2>Shop By Category</h2>

        <button
          type="button"
          onClick={handleTrendyClick}
        >
          See All →
        </button>
      </CollectionsTitle>

      {/* COLLECTION CARDS */}

      <Collections>
        {/* TRENDY */}

        <CollectionCard onClick={handleTrendyClick}>
          <img
            src={TrendyImage}
            alt="Trendy Collection"
            loading="lazy"
          />

          <div className="overlay">
            <h3>Trendy Collection</h3>
            <p>Latest styles curated for you</p>
          </div>
        </CollectionCard>

        {/* TRADITIONAL */}

        <CollectionCard onClick={handleTraditionalClick}>
          <img
            src={TraditionalImage}
            alt="Traditional Collection"
            loading="lazy"
          />

          <div className="overlay">
            <h3>Traditional Collection</h3>
            <p>Elegant and timeless ethnic wear</p>
          </div>
        </CollectionCard>

        {/* JEWELLERY */}

        <CollectionCard onClick={handleJewelleryClick}>
          <img
            src={JewelleryImage}
            alt="Jewellery Collection"
            loading="lazy"
          />

          <div className="overlay">
            <h3>Jewellery Collection</h3>
            <p>Elegant accessories for your look</p>
          </div>
        </CollectionCard>
      </Collections>
    </Section>
  );
};

export default YourBestColors;

