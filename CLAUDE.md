# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Chrome Extension (Manifest V3) that uses Claude API to analyze novel content and generate interactive timeline visualizations. Users can browse novel websites, trigger analysis via the popup, and explore the timeline in a side panel with click-to-jump navigation back to source text.

## Commands

```bash
npm run dev          # Vite dev server with HMR
npm run build        # Production build (outputs to dist/)
npm run test         # Run all tests once
npm run test:watch   # Run tests in watch mode
npm run test:coverage # Tests with coverage report
npm run lint         # TypeScript type check (tsc --noEmit)
```

Run a single test file:
```bash
npx vitest run tests/unit/utils.test.ts
```

Run tests matching a pattern:
```bash
npx vitest run -t "test name pattern"
```

## Architecture

Chrome Extension with 4 entry points, bundled by Vite + `@crxjs/vite-plugin`:

```
src/
  popup/          → Extension popup (API key config, trigger analysis, novel list)
  background/     → Service worker (orchestrates AI analysis, message routing)
  content/        → Content scripts (DOM extraction, chapter parsing, overlay panel)
  sidepanel/      → Side panel (full vis-timeline view + summary)
  ai/             → Claude API client, prompt templates, response parser
  visualization/  → TimelineRenderer (vis-timeline), SummaryPanel
  storage/        → IndexedDB wrapper via `idb` library
  shared/         → Types, constants, utilities
```

### Data Flow

1. **Content Script** (`extractor.ts`) extracts novel text from the page DOM using site-specific selectors (qidian.com, zongheng.com, jjwxc.net, or generic fallback)
2. **Chapter Parser** splits extracted text into chapters using regex patterns (第X章/节/回/卷, Chapter X, etc.)
3. **Popup** sends `EXTRACT_CONTENT` to content script, then `ANALYZE_NOVEL` to background with extracted text + API key
4. **Background Service Worker** receives text, calls Claude API per chapter, merges results, saves to IndexedDB, broadcasts `ANALYSIS_COMPLETE`
5. **Side Panel** receives analysis data, renders vis-timeline + summary panel
6. **Content Overlay** shows a mini-panel on the page itself with jump-to-position support via `PositionMapper` (TreeWalker-based text offset → DOM element mapping)

### Message Types

Chrome Extension messaging uses a discriminated union (`MessageType` in `src/shared/types.ts`): `EXTRACT_CONTENT`, `ANALYZE_NOVEL`, `ANALYSIS_COMPLETE`, `ANALYSIS_PROGRESS`, `JUMP_TO_POSITION`, `GET_ANALYSIS`, `TOGGLE_PANEL`, `ERROR`.

## Key Patterns

- **Manifest V3**: Service worker (not persistent background page), side panel API for full-width timeline
- **`@crxjs/vite-plugin`**: Handles Chrome Extension bundling, auto-generates manifest entries from source files
- **AI client**: Uses `@anthropic-ai/sdk` with `dangerouslyAllowBrowser: true` (required for Chrome Extension context)
- **Storage**: `NovelDatabase` class wraps IndexedDB via `idb` — `saveNovel()`, `getNovel()`, `listNovels()`, `deleteNovel()`
- **Position mapping**: `PositionMapper.buildIndex()` walks the DOM with TreeWalker to build text-offset-to-element index, enabling click-to-jump from timeline nodes to exact DOM positions

## Testing

- **Framework**: vitest with `happy-dom` environment
- **IndexedDB**: `fake-indexeddb` polyfill for storage tests (loaded in `tests/setup.ts`)
- **Chrome APIs**: Mocked manually in test files (`chrome.storage`, `chrome.runtime`, `chrome.tabs`)
- **Test location**: `tests/unit/` for module tests, `tests/integration/` for cross-module flows
- **84 tests** across 9 test files covering utils, storage, extractor, chapter parser, AI client/parser, timeline renderer, position mapper, and content flow integration

## Tech Stack

| Component | Technology |
|-----------|-----------|
| Bundler | Vite 8 + @crxjs/vite-plugin |
| Language | TypeScript 6 (strict mode, ES2020) |
| AI | @anthropic-ai/sdk (Claude claude-sonnet-4-6-20250514) |
| Timeline | vis-timeline 8.5 |
| Graphs | d3 7.9 |
| Storage | idb 8 (IndexedDB wrapper) |
| Testing | vitest 4 + happy-dom + fake-indexeddb |
