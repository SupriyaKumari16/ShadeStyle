
import "@fontsource/sirin-stencil";
import "@fontsource/kaushan-script";

import { createGlobalStyle } from "styled-components";

const GlobalStyles = createGlobalStyle`
  *,
  *::before,
  *::after {
    margin: 0;
    padding: 0;
    box-sizing: border-box;
  }

  html,
  body,
  #root {
    width: 100%;
    min-height: 100%;
  }

  html {
    scroll-behavior: auto;
    -webkit-text-size-adjust: 100%;
  }

  html.has-scroll-smooth {
    overflow: hidden;
    position: fixed;
    left: 0;
    right: 0;
    top: 0;
    bottom: 0;
  }

  body {
    width: 100%;
    min-height: 100vh;
    font-family: "Sirin Stencil", sans-serif;
    overflow-x: hidden;

    /* Original GitHub background restored */
    background-color: #F1F5F2;
    color: #123333;

    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;
  }

  #root {
    overflow-x: clip;
  }

  h1,
  h2,
  h3,
  h4,
  h5,
  h6 {
    margin: 0;
    padding: 0;
  }

  a {
    color: inherit;
    text-decoration: none;
  }

  button,
  input,
  textarea,
  select {
    font: inherit;
  }

  img,
  video,
  svg {
    max-width: 100%;
  }

  img,
  video {
    display: block;
  }
`;

export default GlobalStyles;


