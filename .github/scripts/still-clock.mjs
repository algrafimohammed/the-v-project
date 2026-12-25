// Loaded before `vite build` when two builds are compared: SvelteKit names each build after the
// time it was made, so two builds of the same code would otherwise differ.
Date.now = () => 1700000000000;
