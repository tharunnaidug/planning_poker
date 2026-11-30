# Planning Poker
Four-device Agile estimation app: one non-voting host and three voting participants. Votes are held server-side and hidden from other players until the host reveals them. A room code and invite link connect participants; the browser refreshes the shared state roughly every second.

## Story library and skit workflow
The host chooses one of five predefined e-commerce user stories at room creation, then shares the room code or invite link with three voters. Everyone sees the same full user story. Each participant selects a Fibonacci card. After all three vote, the host reveals the votes.
- **Revote same story**: after reveal, clears every vote, increments the round number, and keeps the identical story and participants.
- **Load story**: selects a different predefined story, clears votes, and starts round 1. If voting has started, reveal the current votes first.
- Unanimous votes are recorded under Agreed estimates for the room. Revoting or reloading that story clears its earlier estimate.
- Suggested skit: choose US-01; vote 3, 5, 8; reveal; discuss; revote 5, 5, 5; reveal consensus; load US-02 if desired.

The host can edit any of the five predefined stories directly in the website: select it under Edit story library, click Edit selected story, update its title and description, then click Save changes. Changes apply only to that room. Editing the active story is allowed before voting or after reveal and starts a fresh round 1; editing an inactive story does not affect the current round. Editing a story clears its previous agreed estimate. Revote preserves the edited title and description.

## Run locally
Install Node.js 20 or newer. Open this folder in VS Code, open a terminal, then run `npm start`. Visit http://localhost:3000. Test using four separate browser tabs/windows (open the invite link in fresh tabs or different browser profiles). No packages or database required.

## Deploy to Render
1. Create a GitHub repository and upload the contents of this folder (including package.json, server.js, and public/index.html).
2. Sign in at https://dashboard.render.com and create a Web Service from that repository.
3. Runtime: Node. Build command: `npm install`. Start command: `npm start`. Choose Free if offered. Leave root directory blank if the project is at the repository root.
4. Deploy, open the assigned onrender.com URL, create a room, and share its invite link.
5. Before the skit, open the URL and test all four devices. Free instances can sleep and take time to wake up.

## Limitations
Room data is in memory, not persisted. It is lost when the server restarts or after six hours of inactivity. Seats remain reserved if a participant leaves the view. Create a new room if a seat is lost. This is a demonstration project, not a production service; there are no accounts or long-term storage. All three voters must vote before reveal. The host cannot vote, even through the API. The host controls the reveal and next round.

## Test
Run `npm test` to check the backend workflow, including vote privacy and host permissions.
