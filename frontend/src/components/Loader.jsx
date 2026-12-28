
import { motion } from "framer-motion";
import styled from "styled-components";

const Container = styled(motion.div)`
  position: fixed;
  inset: 0;
  width: 100%;
  min-height: 100vh;
  min-height: 100dvh;

  z-index: 9999;

  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;

  background-color: black;

  overflow: hidden;
  touch-action: none;

  svg {
    width: clamp(65px, 10vw, 140px);
    height: auto;
    overflow: visible;
    stroke-linejoin: round;
    stroke-linecap: round;
    flex-shrink: 0;

    g {
      path {
        stroke: #fff;
      }
    }
  }

  @media (max-width: 48em) {
    svg {
      width: clamp(65px, 20vw, 110px);
    }
  }

  @media (max-width: 30em) {
    svg {
      width: 70px;
    }
  }
`;

const pathVariants = {
  hidden: {
    opacity: 0,
    pathLength: 0,
  },

  visible: {
    opacity: 1,
    pathLength: 1,

    transition: {
      duration: 2,
      ease: "easeInOut",
    },
  },
};

const textVariants = {
  hidden: {
    opacity: 0,
  },

  visible: {
    opacity: 1,

    transition: {
      duration: 1,
      repeat: Infinity,
      repeatType: "reverse",
      ease: "easeInOut",
    },
  },
};

const Text = styled(motion.span)`
  font-size: ${(props) => props.theme.fontxl};
  color: ${(props) => props.theme.text};
  padding-top: 0.5rem;
  text-align: center;

  @media (max-width: 48em) {
    font-size: ${(props) => props.theme.fontlg};
  }
`;

const Loader = () => {
  return (
    <Container
      initial={{ y: 0, opacity: 1 }}
      exit={{ y: "100%", opacity: 0 }}
      transition={{ duration: 2 }}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 64 64"
        fill="none"
        aria-label="ShadeStyles loading animation"
        role="img"
      >
        <g>
          <motion.path
            variants={pathVariants}
            initial="hidden"
            animate="visible"
            d="M12 20h40l-3 36H15L12 20Z"
            stroke="#fff"
            strokeWidth="2"
          />

          <motion.path
            variants={pathVariants}
            initial="hidden"
            animate="visible"
            d="M23 20v-4a9 9 0 0 1 18 0v4"
            stroke="#fff"
            strokeWidth="2"
          />
        </g>
      </svg>

      <Text
        variants={textVariants}
        initial="hidden"
        animate="visible"
      >
        ShadeStyle
      </Text>
    </Container>
  );
};

export default Loader;

