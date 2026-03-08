# 🗳️ Democracy Survival Arena

A **modern, high-quality futuristic browser board game** built with HTML5 Canvas, CSS3, and vanilla JavaScript. Race across the Democratic Hexagon Board to reach the **Democracy Core** and win!

---

## 🎮 Live Entry Point

| Path | Description |
|------|-------------|
| `/index.html` | Main entry — Registration screen → Game → Win screen |

---

## ✅ Completed Features

### Registration Screen
- [x] Animated futuristic title with shimmer gradient
- [x] Orbiting hex-ring logo animation
- [x] Player count selector (2–4 players)
- [x] Colour-coded player name inputs
- [x] Glowing LAUNCH GAME button

### Game Board
- [x] Triangle hexagon grid (21 hexes, 6 rows)
- [x] Perfectly aligned honeycomb hexagon layout
- [x] 3D gradient fills with top-light bevel highlights
- [x] Animated glow/shadow per hex type
- [x] Dot-grid background and radial board glow
- [x] Subtle inter-hex connectors

### Hex Types
| Type | Visual | Reward |
|------|--------|--------|
| Normal | Blue-grey gradient | +1 point on landing |
| Safe Zone ×9 | Unique colour + icon + glow particles | +1 point + cannot be displaced |
| Democracy Core | Gold pulsing + 👑 label | +10 points → instant win |

### Safe Zone Names & Icons
🗽 Liberty · 🗳️ Election · 📡 Media · 📜 Policy · 💥 Scandal · ⚖️ Court · ✊ Protest · 🤝 Equality · 🔱 Justice

### Game Rules
- [x] Players roll a 3D animated CSS dice (1–6)
- [x] Movement animates step-by-step across hexagons
- [x] Landing on Normal hex occupied by another player → that player restarts from start
- [x] Players on Safe Zones are **immune** from displacement
- [x] Reaching Democracy Core = instant victory + Win screen

### Player Tokens
- [x] Smooth 3D radial-gradient circular tokens
- [x] Colour-matched per player (Cyan / Red / Green / Gold)
- [x] Active player bounces and pulses
- [x] Multiple tokens on same cell auto-offset

### UI / HUD
- [x] Top HUD: title + mute & restart buttons
- [x] Left panel: player score cards with active-turn highlight
- [x] Right panel: 3D CSS dice, roll button, game log, legend
- [x] Turn banner (animated slide-in/out)
- [x] Toast notifications for key events
- [x] In-game log with colour-coded entries

### Audio
- [x] Full Web Audio API procedural sound engine
- [x] Dice roll, token move, landing, safe-zone landing, elimination, win sounds
- [x] Mute toggle

### Particles
- [x] Background star field + floating hex shapes
- [x] Orbiting particles on Safe Zones & Democracy Core
- [x] Win screen confetti explosion

### Performance
- [x] 60 FPS canvas rendering loop (requestAnimationFrame)
- [x] HiDPI / Retina canvas support (device pixel ratio)
- [x] dt-based animation (frame-rate independent)
- [x] Capped DPR at 2× for mobile safety

---

## 📁 File Structure

```
index.html          — Main HTML (3 screens: register / game / win)
css/
  style.css         — Full styling, animations, responsive layout
js/
  audio.js          — Web Audio API sound engine
  particles.js      — Background stars & win confetti
  game.js           — Game engine: board, hex rendering, logic, UI
```

---

## 🎯 How to Play

1. Choose 2–4 players and enter their names
2. Press **LAUNCH GAME**
3. On each turn, press **ROLL DICE**
4. Your token moves forward that many spaces
5. **Land on a normal hex someone else occupies** → they restart!
6. **Safe Zones** protect the occupant — they cannot be sent back
7. First player to reach the golden **DEMOCRACY CORE** wins 🏆

---

## 🚀 Recommended Next Steps

- [ ] Add AI computer player mode
- [ ] Add special event cards per safe zone (e.g., skip next turn, move backward)
- [ ] Add online multiplayer via WebSocket / TableAPI
- [ ] Add board zoom/pan for small screens
- [ ] Persist high scores with the RESTful Table API
- [ ] Add animated intro cutscene
- [ ] Add background music loop (Web Audio)

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Rendering | HTML5 Canvas 2D API (60fps rAF loop) |
| 3D Dice | CSS3 `transform-style: preserve-3d` |
| Fonts | Google Fonts — Orbitron + Exo 2 |
| Particles | Vanilla JS canvas (no libraries) |
| Audio | Web Audio API (procedural synthesis) |
| Styling | CSS Custom Properties + Glassmorphism |
| Data | Client-side state (no backend needed) |

---

*v1.0 · Democracy Survival Arena · 2026*
