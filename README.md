# Rain Shepherd

A cozy-yet-tense single-screen HTML5 weather game where you guide a single rain cloud over a living valley across endless changing seasons.

## Features
- **One-screen valley diorama** responsive across desktop (16:9), square (1:1), and mobile portrait (9:16).
- **Balance moisture**: keep 5 farm plots inside the lush sweet spot while avoiding drought cracks and floods.
- **Endless seasonal cycle**: Spring, Summer, Monsoon (auto-filling cloud — drain excess over the right cliff waterfall!), and Autumn (fast harvest rush), scaling smoothly into Year 2+.
- **Wind & lightning fires**: wind bends rain streaks and pushes your cloud; extinguish lightning-ignited trees with rain for steam bursts and `SAVED` bonuses.
- **Unlockable cloud skins**: Cumulus, Sakura, Golden, and Spirit.
- **Playgama Bridge v2 SDK**: `game_ready`, loading progress, Bridge Storage saves, platform pause/audio handling, interstitial ads at natural pauses, and opt-in rewarded Rescue Shower.

## Controls
- **Desktop**: Move mouse (or `WASD` / Arrow keys) to guide the cloud · Hold **Left Click** or **Space** to rain · `P` to pause · `M` to mute.
- **Mobile / Tablet**: Drag anywhere to glide the cloud (offset above your finger) · Hold the **RAIN** button to pour.

## Run Locally
Open `index.html` in a browser or serve the directory over HTTP:
```bash
python -m http.server 8765
```
Then visit `http://127.0.0.1:8765/`.
