# Singularity

Jeu d’action 2D top-down à vagues, post-apo cyber. Run jouable de 20 min (greybox).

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

- Déplacement : **WASD**, **ZQSD** (AZERTY) ou **flèches**
- Dash : **Shift-gauche** (direction du mouvement, courte invincibilité)
- Pause et stats live : **Tab**
- Ouvrir un coffre à Scraps : **E** (à portée, si le coût est payable)
- Ramasser un perk au sol : marcher dessus (Surcharge moteur, Cadence max, Bouclier, Jackpot, Joker)
- Ramasser un Crédit : marcher dessus (puce cyan, persistante)
- Level-up : clic sur une upgrade, ou touches **1 / 2 / 3**
- Relancer : bouton **Rejouer** sur l’écran Game Over ou Victoire
- Remise à zéro : bouton **Réinitialiser la sauvegarde** sur l’écran titre (double confirmation)

## Qualité

```bash
npm run lint
npm run typecheck
npm test
npm run build
```
