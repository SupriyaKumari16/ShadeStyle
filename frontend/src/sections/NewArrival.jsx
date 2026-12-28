import { motion } from "framer-motion";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useLayoutEffect, useRef } from "react";
import styled from "styled-components";

import img1 from "../assets/images/model1-optimized.webp";
import img2 from "../assets/images/model2-optimized.webp";
import img3 from "../assets/images/model3-optimized.webp";

const Section = styled.section`
  min-height: 100vh;
  width: 100%;
  margin: 0 auto;

  display: flex;
  justify-content: center;
  align-items: center;

  position: relative;
`;

const Overlay = styled.div`
  position: absolute;

  top: 50%;
  left: 50%;

  transform: translate(-50%, -50%);

  width: 30vw;
  height: 90vh;

  box-shadow: 0 0 0 5vw ${(props) => props.theme.text};

  border: 3px solid black;

  z-index: 11;

  @media (max-width: 70em) {
    width: 40vw;
    height: 80vh;
  }

  @media (max-width: 64em) {
    width: 50vw;
    height: 80vh;

    box-shadow: 0 0 0 60vw ${(props) => props.theme.text};
  }

  @media (max-width: 48em) {
    width: 60vw;
    height: 80vh;
  }

  @media (max-width: 30em) {
    width: 80vw;
    height: 60vh;
  }
`;

const Container = styled.div`
  position: absolute;

  top: 0%;
  left: 50%;

  transform: translate(-50%, 0%);

  width: 25vw;
  height: auto;

  display: flex;
  flex-direction: column;

  justify-content: center;
  align-items: center;

  @media (max-width: 64em) {
    width: 30vw;
  }

  @media (max-width: 48em) {
    width: 40vw;
  }

  @media (max-width: 30em) {
    width: 60vw;
  }
`;

const Title = styled(motion.h1)`
  font-size: ${(props) => props.theme.fontxxxl};

  font-family: "Kaushan Script";

  font-weight: 300;

  color: ${(props) => props.theme.body};

  text-shadow: 1px 1px 1px ${(props) => props.theme.text};

  position: absolute;

  top: 2rem;
  left: 1rem;

  z-index: 15;

  @media (max-width: 64em) {
    font-size: ${(props) => props.theme.fontxxl};
  }

  @media (max-width: 48em) {
    font-size: ${(props) => props.theme.fontxl};
  }
`;

const Text = styled.div`
  width: 20%;

  font-size: ${(props) => props.theme.fontlg};

  font-weight: 300;

  position: absolute;

  padding: 2rem;

  top: 0;
  right: 0;

  z-index: 11;

  @media (max-width: 48em) {
    display: none;
  }
`;

const Item = styled.div`
  display: flex;

  flex-direction: column;

  justify-content: center;
  align-items: center;

  margin: 5rem 0;

  img {
    width: 100%;
    height: auto;

    z-index: 5;

    display: block;
  }

  h2 {
    font-weight: 500;
  }
`;

const Photos = ({ img, name }) => {
  return (
    <Item>
      <img
        width="400"
        height="600"
        src={img}
        alt={name}
      />

      <h2>{name}</h2>
    </Item>
  );
};

const NewArrival = () => {
  gsap.registerPlugin(ScrollTrigger);

  const ref = useRef(null);
  const scrollingRef = useRef(null);

  useLayoutEffect(() => {
    const element = ref.current;
    const scrollingElement = scrollingRef.current;

    if (!element || !scrollingElement) return;

    const timeline = gsap.timeline();

    const setupAnimation = () => {
      const mainHeight = scrollingElement.scrollHeight;

      element.style.height = `calc(${mainHeight / 4}px)`;

      timeline.to(element, {
        scrollTrigger: {
          trigger: element,

          start: "top top",

          end: "bottom+=100% top-=100%",

          scroller: ".App",

          scrub: 1,

          pin: true,
        },

        ease: "none",
      });

      timeline.fromTo(
        scrollingElement,
        {
          y: "0%",
        },
        {
          y: "-100%",

          scrollTrigger: {
            trigger: scrollingElement,

            start: "top top",

            end: "bottom top",

            scroller: ".App",

            scrub: 1,
          },
        }
      );

      ScrollTrigger.refresh();
    };

    const timer = setTimeout(() => {
      setupAnimation();
    }, 500);

    return () => {
      clearTimeout(timer);

      timeline.kill();
    };
  }, []);

  return (
    <Section
      ref={ref}
      id="new-arrival"
      className="new-arrival"
    >
      <Overlay />

      <Title
        data-scroll
        data-scroll-speed="-2"
        data-scroll-direction="horizontal"
      >
        New Arrivals
      </Title>

      <Container ref={scrollingRef}>
        <Photos
          img={img1}
          name="Everyday Essentials"
        />

        <Photos
          img={img2}
          name="Statement Dresses"
        />

        <Photos
          img={img3}
          name="Modern Layers"
        />

        <Photos
          img={img1}
          name="New Season"
        />
      </Container>

      <Text
        data-scroll
        data-scroll-speed="-4"
      >
        Discover the latest additions to
        ShadeStyle.

        <br />
        <br />

        Explore fresh silhouettes, modern
        styling and carefully selected pieces
        designed to work with your personal
        color tone.

        <br />
        <br />

        Find something new and create a look
        that feels completely yours.
      </Text>
    </Section>
  );
};

export default NewArrival;