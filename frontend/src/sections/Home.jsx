
import React, { Suspense } from "react";
import styled from "styled-components";

import CoverVideo from "../components/CoverVideo";

const Navbar = React.lazy(
  () => import("../components/Navbar")
);

const Logo = React.lazy(
  () => import("../components/Logo")
);

const Section = styled.section`
  position: relative;
  width: 100%;
  min-height: 100vh;
  height: 100svh;
  max-width: 100%;
  overflow: hidden;
  isolation: isolate;
  background-color: #000;

  @media (max-width: 1024px) {
    min-height: 100svh;
    height: 100svh;
  }

  @media (max-width: 768px) {
    min-height: 100svh;
    height: 100svh;
  }

  @media (max-width: 480px) {
    min-height: 100svh;
    height: 100svh;
  }
`;

const Home = ({ onVideoReady }) => {
  return (
    <Section id="home">
      <CoverVideo onVideoReady={onVideoReady} />

      <Suspense fallback={null}>
        <Logo />
        <Navbar />
      </Suspense>
    </Section>
  );
};

export default Home;


