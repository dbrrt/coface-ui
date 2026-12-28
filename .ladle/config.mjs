/** @type {import('@ladle/react').UserConfig} */
export default {
  stories: "src/stories/**/*.stories.tsx",
  base: "/coface-ui/",
  defaultStory: "overview--dashboard",
  expandStoryTree: true,
  addons: { a11y: { enabled: true } },
};
