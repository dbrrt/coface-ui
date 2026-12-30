import { addons } from "storybook/manager-api";
import { create } from "storybook/theming";

const base = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";

addons.setConfig({
  theme: create({ base, brandTitle: "coface-ui", brandUrl: "https://github.com/dbrrt/coface-ui", brandTarget: "_blank" }),
});
