# canvas-flow

An infinite pan/zoom canvas for visual brainstorming. Drop text nodes anywhere, connect them with edges, and use AI to expand or summarize any node.

> Inspired by [gabrielpetersson/infinite-canvas-image-generation](https://github.com/gabrielpetersson/infinite-canvas-image-generation)

## Features

- Infinite canvas with smooth pan (Space+drag) and zoom (scroll)
- Double-click anywhere to create a text node
- Drag nodes to reposition
- Click two nodes to connect them with an edge
- Select a node and press `Cmd+G` to expand it with AI (OpenAI)
- Autosaves to localStorage
- Dark minimal UI

## Controls

| Action | How |
|--------|-----|
| Pan | Space + drag |
| Zoom | Scroll wheel |
| New node | Double-click canvas |
| Move node | Drag it |
| Connect | Click node → click another |
| Edit node | Click to select, then type |
| Delete node | Select + Delete |
| AI expand | Select node + Cmd+G |
| Reset view | Press H |

## Run

```bash
npm install
npm run dev
```

Add your OpenAI API key in the toolbar to use AI features.

## Stack

- TypeScript
- React + Vite
- Tailwind CSS
- OpenAI API (streaming)
- localStorage (no backend)
