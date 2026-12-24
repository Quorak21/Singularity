# Singularity

Jeu d’action 2D top-down à vagues, post-apo cyber. Fondation jouable (Slice 0, greybox).

## Documentation

- [GDD.md](./GDD.md) — vision, boucle, progression persistante, hors-scope
- [AGENTS.md](./AGENTS.md) — stack, architecture, conventions, commandes
- [ROADMAP.md](./ROADMAP.md) — jalons restants en petites PR jouables
- [JOURNAL.md](./JOURNAL.md) — historique des PR mergées

## Lancer le jeu

```bash
npm install
npm run dev
```

Ouvrir l’URL affichée par Vite (par défaut `http://127.0.0.1:5173`).

## Contrôles

- Arme de départ : clic sur une carte, ou touches **1 / 2 / 3**
- Déplacement : **WASD**, **ZQSD** (AZERTY) ou **flèches**
- Dash : **Shift-gauche** (direction du mouvement, courte invincibilité)
- Level-up : clic sur une upgrade, ou touches **1 / 2 / 3**
- Relancer : bouton **Rejouer** (même arme) ou **Changer d’arme** sur l’écran Game Over

## Qualité

```bash
npm run lint
npm run typecheck
npm test
npm run build
```
