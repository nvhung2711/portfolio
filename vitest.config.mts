import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        // Only the site's own tests, not those of agent tooling in .agents and .claude.
        include: ['app/**/*.test.{ts,tsx}'],
    },
});
