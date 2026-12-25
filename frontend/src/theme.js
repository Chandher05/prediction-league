import { extendTheme, theme as base } from "@chakra-ui/react";

const config = {
  initialColorMode: "dark",
  useSystemColorMode: false,
};

const colors = {
  brand: {
    50: "#fff8e6",
    100: "#ffecbf",
    200: "#ffd166",
    300: "#ffc233",
    400: "#f0a91a",
    500: "#c98508",
    600: "#966204",
    700: "#6b4503",
    800: "#3a2b10",
    900: "#231804",
  },
  surface: "#0b1120",
  surfaceMuted: "#161f33",
};

const fonts = {
  heading: `"Barlow Condensed", ${base.fonts.heading}`,
  body: `"Barlow", ${base.fonts.body}`,
};

const styles = {
  global: {
    "html, body": {
      backgroundColor: "surface",
      color: "whiteAlpha.900",
      minHeight: "100%",
      backgroundImage:
        "radial-gradient(ellipse 90% 420px at 50% -120px, rgba(120,150,210,0.28), transparent)",
      backgroundRepeat: "no-repeat",
      backgroundAttachment: "fixed",
    },
    "#root": {
      minHeight: "100vh",
      backgroundColor: "transparent",
    },
    "::selection": {
      backgroundColor: "brand.400",
      color: "gray.900",
    },
  },
};

const components = {
  Container: {
    baseStyle: {
      px: { base: 6, md: 8 },
    },
  },
  Card: {
    baseStyle: {
      bg: "surfaceMuted",
    },
  },
  Heading: {
    baseStyle: {
      color: "whiteAlpha.900",
      letterSpacing: "normal",
    },
  },
  Text: {
    baseStyle: {
      color: "whiteAlpha.800",
    },
  },
  Button: {
    baseStyle: {
      borderRadius: "lg",
      fontWeight: "semibold",
    },
    defaultProps: {
      colorScheme: "brand",
    },
  },
  Table: {
    baseStyle: {
      th: {
        textTransform: "capitalize",
        letterSpacing: "wide",
      },
    },
  },
};

const theme = extendTheme({ config, colors, fonts, styles, components });

export default theme;
