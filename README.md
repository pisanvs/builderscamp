# The Builders Camp: entrevistas

The page where each accepted participant does a voice interview with an ElevenLabs agent, and the door that lets them in by phone or email.

## What is here
- `server/server.ts`: the Railway function (Bun). Serves the door (`/`), the lookup (`POST /entrar`), each participant's page (`/k/<token>`), consent and photo upload. Local copy; the running code is the function "probe" in the Railway project `builders-camp-historias`. Compare before deploying from this file.
- `web/a/`: page assets. `scene.js` (three.js night flight over Santiago), `app.js` (the interview page), `entrar.js` (the door), `app.css`, images and fonts.
- `sim/`: the C light simulations that produced `glow.webp`, `leaf.webp` and `open.webp`.
- `tools/push.sh`: uploads `web/a/*` to the live service. Needs the upload key in a local `.upkey` file.

## What is deliberately not here
Participants are minors. Their application data, the contact roster, the hashed lookup table, interview transcripts, and all keys stay out of this repository. They live in Railway variables (`KIDS_1..8`, `UP_KEY`, `PEPPER`, `ELEVENLABS_API_KEY`, `SALUDO`, `RESETS`) and on the Railway volume (`/data`). Keep the repository private anyway.

## Other pieces
- The agent (prompt, voice, tests) lives in the ElevenLabs workspace.
- The Gebuk font and the logo come from thebuilderscamp.com.
