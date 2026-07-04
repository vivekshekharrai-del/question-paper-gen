# Question Paper Generator — Setup

## First-time setup

1. Add your Anthropic API key to `.env.local`:
   ```
   ANTHROPIC_API_KEY=sk-ant-...
   ```

2. Database is already initialized (`questions.db`). To re-initialize:
   ```
   npm run db:init
   ```

3. Start the dev server:
   ```
   npm run dev
   ```
   Open http://localhost:3000

## Usage

- **Generate** → pick grade, subject, complexity, test type, question count → generates and saves to DB
- **Papers** → see all generated papers with good/bad ratings summary
- **Paper detail** → view questions, toggle answers, rate individual questions (👍/👎), add feedback notes, download PDF

## Alexa Integration (future)

See architecture notes — the `/api/generate` endpoint accepts POST with `{grade, subject, complexity, testType, count}`.
A Lambda function triggered by an Alexa skill can call this endpoint with a fixed profile or voice-parsed parameters.
Requires the app to be internet-accessible (Cloudflare Tunnel recommended for home hosting).
