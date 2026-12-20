# Guided campaign

On the title screen choose **Guided campaign → Begin the story**. Eirik starts in Hrafnvik. Speak to Ylva, then find Ragnar at the chopping block. Follow the gold diamond or use the bearing and distance when the diamond leaves the screen. The bearing points straight at the objective. Walk around buildings and use paths, bridges and boats where needed.

| Key | Action |
| --- | --- |
| W A S D | Move relative to the camera |
| N | Switch between walking and jogging on foot |
| O (hold) | Walk toward an eligible nearby objective or follow a guide |
| Left Alt | Walk while held |
| Shift | Sprint, then return to the previous pace |
| E | Interact or advance a conversation |
| J | Open the illustrated campaign record during guided play |
| M | Check the map |
| I | Inspect carried items |

Walking reduces noise and slows sharp turns. Combat temporarily suspends the walking toggle. Crouching is quieter. Rebind controls in Settings.

### Walking with a guide

When **Hold O to walk** appears, hold the key to approach a person, activity or nearby destination. The minimap zooms toward the gold route and the camera gradually turns behind Eirik. Look around freely with the mouse. Ragnar slows down to walk with you on the way to the meadow. Followers such as Little Brokk adjust their pace as you move.

Release **O** to stop, steer manually to take over, or hold **Shift** and move to sprint. At a conversation or activity, use **E** yourself. After the objective changes, press and hold **O** again for the new walk.

The route search covers up to 80 metres and requires objective markers. It avoids buildings, trees, deep water and sharp drops. If the path is blocked, walk around the obstacle and try again. Combat, mounted travel, raven flight, the ice crossing and selected dangerous sequences stay manual.

### The Long White

Hold **O** to approach the nearest uncut young spruce. Press **E** to use the axe and collect a bough. Each cut saves your progress. After the fourth, follow the diamond back to the lean-to and press **E** to lay the boughs over it. Look for deer tracks by the old birch. Eirik's own bootprints disappear after 30 seconds of play.

## How chapters open

The left page shows all eight parts of the story. Each mark represents one chapter. Select a chapter you reached to see its painting, revealed objectives and items found. **Back to current chapter** returns to your active page. The HUD shows the chapter and objective numbers. The Journal tab still lists side quests.

Follow the current objective and finish the required count. Most chapters follow immediately. At nine summaries, choose the continue button and click or press a key after the new scene loads. The ending after **The Last Lesson** offers the open world or the title screen.

The [full playtest checklist](CAMPAIGN_CHECKLIST.md) gives all 371 steps in order, including spoilers. It is generated from the live quest definitions. A checked box in a player's copy records that player's own test.

## Progress and replay

The campaign uses a browser-local checkpoint named `botn.save.campaign`. Open **Guided campaign → Continue** to resume it. The title screen's general **Continue** option loads the newest save of any kind. Saves stay in the same browser profile on the same website. Clearing site data removes them.

**Start at an Act** allows practice at any chapter with assumed prior progress and equipment. That route, **New Game**, loading a manual copy, and visiting the open world use the regular autosave. They leave the guided checkpoint alone. To restart the campaign, keep a manual copy if desired, then delete the guided slot from **Load Game** on the title screen and confirm.

## Build and verify a chapter

1. Read the relevant scene in [the story](story/THE_RISE_OF_THE_RAVEN_KING.md). Identify the player action, person or place, and any item actually given, spent or transformed.
2. Add the ordered quest ID to `src/data/chapters.js` and its title, description, steps, event keys, counts, markers, renown and successor in the act data. Preserve IDs used by saved games. For a summary boundary also update the end screen and start method.
3. Stage actors and interactions in `src/story/`. Handle restoration as well as first entry. Trigger quest events from actual interactions. Give items through the inventory system. The journal records newly acquired item types on the active chapter and the Inventory tab shows what is still carried.
4. Register chapter paintings, portraits and item art using the existing art manifest workflow. Localize new text in Spanish, Japanese and Simplified Chinese. Run `node tools/story-guide.mjs` to refresh the checklist.
5. Run `npm ci`, `npm run build`, `npm run campaign` and `npm run check`. Chrome must be installed. Use `CHROME_PATH` for a custom location. For the final walk alone run `npm run campaign -- --hill`.
6. Play the changed route in `npm run dev`. Check an uninterrupted approach, a death or reload, any alternate choice, the reward and the next chapter. Record confusing directions and missing interactions. Verify the original regular autosave still loads.

## What the tests establish

- The campaign suite uses an isolated Chrome profile. It checks walking and sprinting, walks to the opening speakers and chopping block, performs the conversations and timed strikes, verifies a saved item and resumes on another page. It takes manual control, then follows Ragnar to the meadow. It also starts the last chapter at the gate and walks to the birch, interacts with Little Brokk and the raven, and waits through the finale.
- Run `node --test tools/check/trail.test.mjs` for obstacle avoidance, interaction distance and manual control checks.
- Run `node tools/campaign.mjs --winter` for a focused check of snow prints, four guided approaches, a checkpoint reload after two cuts and the shelter repair. This is also part of the campaign suite.
- A separate pass sends the expected events to the quest system and checks each step, count, checkpoint, summary button and ending. It replaces scene setup, cutscenes and actual page reloads during this pass. This checks ordering and state transitions. It cannot establish that every corresponding action works in the world.
- The existing check suite opens each chapter, checks performance budgets and translations, and runs selected companion and shield-wall battles. A continuous player run remains the way to verify all routes, balance and story pacing.
