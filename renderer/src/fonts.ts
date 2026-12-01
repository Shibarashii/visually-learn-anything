// Bundled fonts (SPEC: Tech Stack → Look): loaded from node_modules, so renders work offline, contact no
// font CDN, and look the same on every machine. Both are variable fonts covering weights 100–900.
// ponytail: Latin subset only; add the other Fontsource subset files when lessons need other scripts.
import sans from "@fontsource-variable/google-sans-flex/files/google-sans-flex-latin-wght-normal.woff2";
import mono from "@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2";
import { cancelRender, continueRender, delayRender } from "remotion";

const load = (family: string, url: string) => {
  const handle = delayRender(`Loading ${family}`);
  const face = new FontFace(family, `url(${url}) format("woff2")`, { weight: "100 900" });
  face.load().then(
    () => {
      document.fonts.add(face);
      continueRender(handle);
    },
    (error) => cancelRender(error), // fail the render rather than silently fall back to a system font
  );
};

load("Google Sans Flex Variable", sans);
load("JetBrains Mono Variable", mono);
