# Typing Trainer

Minimalist typing trainer that serves random Wikipedia facts. You practice touch typing while learning something new each round.

## Why this stack?

- Next.js + TypeScript: beginner friendly, structured, and production ready.
- App Router API route: easy way to add a backend endpoint without a separate server.
- Tailwind-ready setup: quick to style, easy to scale design system later.
- Vercel hosting: one-click deploy for Next.js and global edge network.

## Features

- Wikipedia sourced random facts (multi-language)
- Live typing feedback with guided caret
- WPM, accuracy, progress, and character count
- Optional key sound effects
- Responsive layout for desktop and mobile screens

## Project structure

```text
typing-trainer/
  src/
	 app/
		api/
		  fact/route.ts        # Server endpoint that fetches/caches Wikipedia facts
		globals.css            # Visual system and custom styles
		layout.tsx             # App shell + fonts + metadata
		page.tsx               # Typing trainer UI and interaction logic
  package.json
```

## Local development

1. Install dependencies:

	```bash
	npm install
	```

2. Start dev server:

	```bash
	npm run dev
	```

3. Open:

	```text
	http://localhost:3000
	```

## How it works

1. The UI calls `/api/fact?lang=en` (or other language code).
2. The API route requests Wikipedia random summary endpoint.
3. The response is sanitized and trimmed for typing-friendly length.
4. The trainer compares typed characters with target text in real time.
5. Stats update continuously:
	- Accuracy = correct characters / typed characters
	- WPM = (correct characters / 5) / minutes elapsed

## Scale strategy

- API caching: response headers use `s-maxage` and stale-while-revalidate.
- Stateless frontend: easy to add database/user accounts later.
- Simple route boundary: `api/fact` can later be moved to a dedicated service if traffic grows.
- Observability ready: easy to add analytics and logging in the API route.

## Hosting (Vercel)

1. Push this folder to a GitHub repository.
2. Go to Vercel and import the repo.
3. Keep defaults (`npm run build`, Next.js framework detected).
4. Click Deploy.

After deploy, Vercel gives you a production URL.

## Roadmap ideas

- Add user profiles and personal bests
- Add timed modes (30s, 60s, 120s)
- Add per-key heatmap and mistake analytics
- Add custom text themes (science, history, space)
- Add streaks and achievements
